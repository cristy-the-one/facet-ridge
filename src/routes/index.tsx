import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { BootScreen } from "@/components/overlay/boot-screen";

const loadGame = () =>
  import("@/components/game/game-app").then((m) => ({ default: m.GameApp }));

const GameApp = lazy(loadGame);

if (typeof window !== "undefined") {
  void loadGame();
}

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <BootScreen />;

  return (
    <Suspense fallback={<BootScreen />}>
      <GameApp />
    </Suspense>
  );
}
