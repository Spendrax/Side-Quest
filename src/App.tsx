import { useSession } from "./hooks/useSession";
import { useCrew } from "./hooks/useCrew";
import { Login } from "./components/Login";
import { NewPassword } from "./components/NewPassword";
import { CrewSetup } from "./components/CrewSetup";
import { MissionHQ } from "./components/MissionHQ";
import { Toaster } from "./components/Toaster";

export function App() {
  const { session, loading, recovering, doneRecovering } = useSession();
  return (
    <>
      {loading ? null : recovering ? (
        <NewPassword onDone={doneRecovering} />
      ) : session ? (
        <SignedIn userId={session.user.id} />
      ) : (
        <Login />
      )}
      <Toaster />
    </>
  );
}

function SignedIn({ userId }: { userId: string }) {
  const { profile, crew, loading, error, reload } = useCrew(userId);
  if (loading) return null;
  if (error || !profile) return <p className="error" style={{ padding: 24 }}>{error ?? "Profile not found"}</p>;
  if (!crew) return <CrewSetup onJoined={reload} />;
  return <MissionHQ me={profile} crew={crew} />;
}
