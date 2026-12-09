import { useEffect, useMemo, useState } from "react";
import { Bell, BellOff, LogOut, Radio } from "lucide-react";
import { MissionMap, type MapBlip, type MapPin } from "./MissionMap";
import { MissionList } from "./MissionList";
import { MissionForm } from "./MissionForm";
import { useMissions } from "../hooks/useMissions";
import { useMissionDraft } from "../hooks/useMissionDraft";
import { useCrewBlips } from "../hooks/useCrewBlips";
import { useLocationSharing } from "../hooks/useLocationSharing";
import { usePush } from "../hooks/usePush";
import { supabase } from "../lib/supabase";
import { notifyCrew } from "../lib/notify";
import { toast } from "../lib/toast";
import type { Crew, Profile } from "../lib/types";
import styles from "./MissionHQ.module.css";

// The main screen: live map on top, quest log or new-mission form underneath.
export function MissionHQ({ me, crew }: { me: Profile; crew: Crew }) {
  const [view, setView] = useState<"list" | "new">("list");
  const [focus, setFocus] = useState<{ lat: number; lng: number } | null>(null);
  const [sending, setSending] = useState(false);

  const { missions, error } = useMissions(crew.id);
  const draft = useMissionDraft();
  const crewBlips = useCrewBlips(crew.id);
  const location = useLocationSharing(me.id, crew.id);
  const push = usePush(me.id);

  const names = useMemo(() => Object.fromEntries(crew.members.map((m) => [m.id, m.display_name])), [crew.members]);

  useEffect(() => {
    if (location.error) toast.error(location.error);
  }, [location.error]);

  const pins = useMemo<MapPin[]>(() => {
    if (view === "new") {
      return draft.objectives.reduce<MapPin[]>(
        (acc, o, i) =>
          o.lat !== null && o.lng !== null
            ? [...acc, { id: `d${o.key}`, lat: o.lat, lng: o.lng, label: o.title || o.place_label, number: i + 1, tone: "draft" }]
            : acc,
        [],
      );
    }
    return (missions ?? []).reduce<MapPin[]>((acc, m) => {
      if (m.status !== "open") return acc;
      m.objectives.forEach((o, i) => {
        if (o.lat !== null && o.lng !== null && !o.done) {
          acc.push({ id: `o${o.id}`, lat: o.lat, lng: o.lng, label: `${m.name}: ${o.title}`, number: i + 1, tone: "open" });
        }
      });
      return acc;
    }, []);
  }, [view, draft.objectives, missions]);

  const blips = useMemo<MapBlip[]>(() => {
    const others = crewBlips.reduce<MapBlip[]>(
      (acc, b) => (b.user_id === me.id ? acc : [...acc, { id: b.user_id, name: names[b.user_id] ?? "Crew", lat: b.lat, lng: b.lng, isMe: false }]),
      [],
    );
    return location.me ? [...others, { id: me.id, name: me.display_name, ...location.me, isMe: true }] : others;
  }, [crewBlips, location.me, me, names]);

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
          focus={focus}
          onTap={view === "new" ? draft.dropPin : undefined}
          hint={view === "new" ? `Tap map to drop pin ${draft.active + 1}` : undefined}
        />
      </div>

      <main className={styles.panel}>
        <div className={styles.userBar}>
          <div className={styles.avatar}>{me.display_name.slice(0, 1).toUpperCase()}</div>
          <div className={styles.who}>
            <div className={styles.name}>{me.display_name}</div>
            <div className={styles.sub}>
              Crew <span className={styles.tag}>{crew.invite_code}</span>
            </div>
          </div>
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
        {!push.enabled && view === "list" && (
          <button type="button" className={styles.alertNudge} onClick={togglePush}>
            <Bell size={16} /> Turn on mission alerts so new missions ping this phone.
          </button>
        )}

        {view === "list" ? (
          <MissionList
            missions={missions}
            names={names}
            meId={me.id}
            onNew={() => setView("new")}
            onToggle={onToggle}
            onSetStatus={onSetStatus}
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
    </div>
  );
}
