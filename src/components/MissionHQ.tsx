import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, Heart, LogOut, Radio } from "lucide-react";
import { MissionMap, type MapBlip, type MapPin } from "./MissionMap";
import { MissionList } from "./MissionList";
import { MissionForm } from "./MissionForm";
import { InstallButton } from "./InstallButton";
import { MissionPassed } from "./MissionPassed";
import { RewardsShop } from "./RewardsShop";
import { Avatar } from "./Avatar";
import { useMissions } from "../hooks/useMissions";
import { useMissionDraft } from "../hooks/useMissionDraft";
import { useCrewBlips } from "../hooks/useCrewBlips";
import { useLocationSharing } from "../hooks/useLocationSharing";
import { usePush } from "../hooks/usePush";
import { useRewards } from "../hooks/useRewards";
import { supabase } from "../lib/supabase";
import { notifyCrew } from "../lib/notify";
import { toast } from "../lib/toast";
import { markSeen, readSeen } from "../lib/seenMissions";
import { distanceLabel } from "../lib/distance";
import { uploadAvatar } from "../lib/avatar";
import type { Crew, Profile, Reward } from "../lib/types";
import styles from "./MissionHQ.module.css";

// The main screen: live map on top, quest log or new-mission form underneath.
export function MissionHQ({ me, crew }: { me: Profile; crew: Crew }) {
  const [view, setView] = useState<"list" | "new" | "rewards">("list");
  const [banner, setBanner] = useState<{ name: string; hearts: number } | null>(null);
  const [focus, setFocus] = useState<{ lat: number; lng: number } | null>(null);
  const [sending, setSending] = useState(false);
  const [newIds, setNewIds] = useState<Set<number>>(() => new Set());
  const [spotlight, setSpotlight] = useState<string | null>(null);

  const { missions, error } = useMissions(crew.id);
  const draft = useMissionDraft();
  const crewBlips = useCrewBlips(crew.id);
  const location = useLocationSharing(me.id, crew.id);
  const push = usePush(me.id);
  const shop = useRewards(crew.id);

  const names = useMemo(() => Object.fromEntries(crew.members.map((m) => [m.id, m.display_name])), [crew.members]);
  const avatars = useMemo(() => Object.fromEntries(crew.members.map((m) => [m.id, m.avatar_url])), [crew.members]);
  const myAvatar = avatars[me.id] ?? null;
  const [uploading, setUploading] = useState(false);
  const changePicture = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      await uploadAvatar(me.id, file);
      toast("Picture updated");
    } catch (e) {
      toast.error("Couldn't change the picture", (e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    if (location.error) toast.error(location.error);
  }, [location.error]);

  // A mission that just went from open to done (by either of you): MISSION PASSED banner.
  // Also refresh the hearts, since finishing objectives earns them.
  const lastStatus = useRef<Map<number, string> | null>(null);
  const { reloadScores } = shop;
  useEffect(() => {
    if (!missions) return;
    const before = lastStatus.current;
    const justPassed = before ? missions.find((m) => m.status === "done" && before.get(m.id) === "open") : undefined;
    if (justPassed) setBanner({ name: justPassed.name, hearts: justPassed.objectives.reduce((n, o) => n + o.reward, 0) });
    lastStatus.current = new Map(missions.map((m) => [m.id, m.status]));
    void reloadScores();
  }, [missions, reloadScores]);
  const closeBanner = useCallback(() => setBanner(null), []);

  // Missions from the crew that this phone hasn't seen yet: tag them NEW QUEST and fly to the first one.
  useEffect(() => {
    if (!missions) return;
    const seen = readSeen();
    const fresh = missions.reduce<number[]>(
      (acc, m) => (m.status === "open" && m.created_by !== me.id && !seen.has(m.id) ? [...acc, m.id] : acc),
      [],
    );
    if (fresh.length === 0) return;
    markSeen(fresh);
    setNewIds((prev) => new Set([...prev, ...fresh]));
    const first = missions.find((m) => m.id === fresh[0])!;
    const pinned = first.objectives.find((o) => o.lat !== null && o.lng !== null && !o.done);
    if (pinned) setSpotlight(`o${pinned.id}`);
    else toast("New quest", first.name);
  }, [missions, me.id]);

  const pins = useMemo<MapPin[]>(() => {
    if (view === "new") {
      return draft.objectives.reduce<MapPin[]>(
        (acc, o) =>
          o.lat !== null && o.lng !== null
            ? [
                ...acc,
                {
                  id: `d${o.key}`,
                  lat: o.lat,
                  lng: o.lng,
                  type: o.type,
                  reward: o.reward,
                  title: o.title || "New objective",
                  details: o.details || null,
                  place: o.place_label || null,
                  fromName: me.display_name,
                  fromAvatar: myAvatar,
                  isNew: false,
                  draft: true,
                },
              ]
            : acc,
        [],
      );
    }
    const blipOf = (userId: string) =>
      userId === me.id ? location.me : (crewBlips.find((b) => b.user_id === userId) ?? null);
    return (missions ?? []).reduce<MapPin[]>((acc, m) => {
      if (m.status !== "open") return acc;
      const runner = m.accepted_by ? blipOf(m.accepted_by) : null;
      m.objectives.forEach((o) => {
        if (o.lat === null || o.lng === null || o.done) return;
        acc.push({
          id: `o${o.id}`,
          lat: o.lat,
          lng: o.lng,
          type: o.type,
          reward: o.reward,
          title: o.title,
          details: o.details,
          place: o.place_label,
          fromName: names[m.created_by] ?? "Your crew",
          fromAvatar: avatars[m.created_by],
          isNew: newIds.has(m.id),
          dueAt: m.due_at,
          acceptedBy: m.accepted_by ? (m.accepted_by === me.id ? "You" : names[m.accepted_by] ?? "Crew") : null,
          acceptedDistance: runner ? distanceLabel(runner, { lat: o.lat, lng: o.lng }) : null,
        });
      });
      return acc;
    }, []);
  }, [view, draft.objectives, missions, names, avatars, myAvatar, me.id, me.display_name, newIds, crewBlips, location.me]);

  const blips = useMemo<MapBlip[]>(() => {
    const others = crewBlips.reduce<MapBlip[]>(
      (acc, b) => (b.user_id === me.id ? acc : [...acc, { id: b.user_id, name: names[b.user_id] ?? "Crew", avatar: avatars[b.user_id], lat: b.lat, lng: b.lng, isMe: false }]),
      [],
    );
    return location.me ? [...others, { id: me.id, name: me.display_name, avatar: myAvatar, ...location.me, isMe: true }] : others;
  }, [crewBlips, location.me, me, names, avatars, myAvatar]);

  const sendMission = async () => {
    setSending(true);
    const { data: missionId, error } = await supabase.rpc("create_mission", draft.toRpcArgs());
    setSending(false);
    if (error) return toast.error("Couldn't send the mission", error.message);
    const hearts = "♥".repeat(Math.max(...draft.objectives.map((o) => o.reward)));
    void notifyCrew(`New mission from ${me.display_name}`, `${draft.name.trim()} ${hearts}`, `mission-${missionId}`);
    toast("Mission sent", "Your crew just got the notification.");
    draft.reset();
    setView("list");
  };

  const passed = (missionId: number | string, name: string) =>
    void notifyCrew("MISSION PASSED", `${me.display_name} finished "${name}"`, `done-${missionId}`);

  const onToggle = async (objectiveId: number, done: boolean, name: string) => {
    const { data, error } = await supabase.rpc("toggle_objective", { p_objective_id: objectiveId, p_done: done });
    if (error) return toast.error(error.message);
    if (data === "done") passed(objectiveId, name);
  };

  const onSetStatus = async (missionId: number, done: boolean, name: string) => {
    const { error } = await supabase.rpc("set_mission_status", { p_mission_id: missionId, p_done: done });
    if (error) return toast.error(error.message);
    if (done) passed(missionId, name);
  };

  const onAccept = async (missionId: number, accept: boolean, name: string) => {
    const { error } = await supabase.rpc("accept_mission", { p_mission_id: missionId, p_accept: accept });
    if (error) return toast.error(error.message);
    if (accept) {
      void notifyCrew("ON MY WAY", `${me.display_name} accepted "${name}"`, `accept-${missionId}`);
      if (!location.sharing) toast("Mission accepted", "Turn on 📡 so they can see your blip coming.");
    }
  };

  const addReward = async (name: string, cost: number) => {
    const { error } = await supabase.from("rewards").insert({ crew_id: crew.id, name, cost, created_by: me.id });
    if (error) toast.error(error.message);
  };
  const removeReward = async (rewardId: number) => {
    const { error } = await supabase.from("rewards").delete().eq("id", rewardId);
    if (error) toast.error(error.message);
  };
  const redeem = async (reward: Reward) => {
    const { data, error } = await supabase.rpc("redeem_reward", { p_reward_id: reward.id });
    if (error) return toast.error(error.message);
    toast("Reward unlocked", `"${reward.name}" · ${data} ♥ left`);
    void notifyCrew("REWARD REDEEMED", `${me.display_name} spent ${reward.cost} ♥ on "${reward.name}"`, `reward-${Date.now()}`);
  };

  const onDelete = async (missionId: number) => {
    const { error } = await supabase.from("missions").delete().eq("id", missionId);
    if (error) toast.error(error.message);
  };

  const togglePush = () =>
    (push.enabled ? push.disable() : push.enable()).catch((e: Error) => toast.error("Mission alerts", e.message));

  const alone = crew.members.length < 2;

  return (
    <div className={styles.screen}>
      <div className={styles.mapArea}>
        <MissionMap
          pins={pins}
          blips={blips}
          me={location.me}
          focus={focus}
          spotlight={view === "list" ? spotlight : null}
          onTap={view === "new" ? draft.dropPin : undefined}
          hint={view === "new" ? `Tap map to drop pin ${draft.active + 1}` : undefined}
        />
      </div>

      <main className={styles.panel}>
        <div className={styles.userBar}>
          <label className={styles.avatarPick} aria-label="Change my picture" title="Change my picture">
            <Avatar className={`${styles.avatar} ${uploading ? styles.busy : ""}`} name={me.display_name} url={myAvatar} />
            <input type="file" accept="image/*" hidden onChange={(e) => void changePicture(e.target.files?.[0])} />
          </label>
          <div className={styles.who}>
            <div className={styles.name}>{me.display_name}</div>
            <div className={styles.sub}>
              Crew <span className={styles.tag}>{crew.invite_code}</span>
            </div>
          </div>
          <button type="button" className={styles.score} onClick={() => setView("rewards")} aria-label="Your hearts and the rewards shop">
            {shop.balance(me.id)} <Heart size={16} fill="currentColor" strokeWidth={0} />
          </button>
          <button
            type="button"
            className={`${styles.iconBtn} ${location.sharing ? styles.on : ""}`}
            onClick={location.toggle}
            aria-pressed={location.sharing}
            aria-label={location.sharing ? "Stop sharing my location" : "Share my location on the map"}
          >
            <Radio size={20} />
          </button>
          <button
            type="button"
            className={`${styles.iconBtn} ${push.enabled ? styles.on : ""}`}
            onClick={togglePush}
            aria-pressed={push.enabled}
            aria-label={push.enabled ? "Turn off mission alerts" : "Turn on mission alerts"}
          >
            {push.enabled ? <Bell size={20} /> : <BellOff size={20} />}
          </button>
          <button type="button" className={styles.iconBtn} onClick={() => void supabase.auth.signOut()} aria-label="Log out">
            <LogOut size={20} />
          </button>
        </div>

        {alone && (
          <p className={styles.invite}>
            Your crew is just you. Send this code to your partner so they can join: <b>{crew.invite_code}</b>
          </p>
        )}
        {view === "list" && <InstallButton />}
        {!push.enabled && view === "list" && (
          <button type="button" className={styles.alertNudge} onClick={togglePush}>
            <Bell size={16} /> Turn on mission alerts so new missions ping this phone.
          </button>
        )}

        {view === "rewards" ? (
          <RewardsShop
            crew={crew}
            meId={me.id}
            rewards={shop.rewards}
            redemptions={shop.redemptions}
            balance={shop.balance}
            onAdd={addReward}
            onRemove={removeReward}
            onRedeem={redeem}
            onBack={() => setView("list")}
          />
        ) : view === "list" ? (
          <MissionList
            missions={missions}
            names={names}
            meId={me.id}
            onNew={() => setView("new")}
            onToggle={onToggle}
            onSetStatus={onSetStatus}
            onAccept={onAccept}
            onDelete={onDelete}
            onFocusPlace={setFocus}
          />
        ) : (
          <MissionForm
            draft={draft}
            near={location.me ?? focus}
            onFocusPlace={setFocus}
            onBack={() => setView("list")}
            onSubmit={sendMission}
            submitting={sending}
          />
        )}
        {error && <p className="error">{error}</p>}
      </main>
      {banner && <MissionPassed name={banner.name} hearts={banner.hearts} onDone={closeBanner} />}
    </div>
  );
}
