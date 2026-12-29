import { useRef, useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Slider } from "./components/ui/slider";
import { date, clock, type Network, type Run } from "./engine";
export function useSimulation(net: Network, enabled: boolean) {
  const [time, seek] = useState(() => Date.now() / 60000 + 330);
  const [rate, speed] = useState(10);
  const [playing, play] = useState(true);
  const [runs, set] = useState<Run[]>([]);
  const worker = useRef<Worker | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const thread = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = thread;
    thread.onmessage = (e) => set(e.data.runs);
    thread.postMessage({ network: net, time });
    return () => {
      worker.current = null;
      thread.terminate();
      set([]);
    };
  }, [enabled, net]);
  useEffect(() => {
    worker.current?.postMessage({ time });
  }, [time]);
  useEffect(() => {
    if (!playing || !enabled) return;
    let last = performance.now();
    const id = setInterval(() => {
      const current = performance.now(),
        elapsed = current - last;
      last = current;
      if (!document.hidden) seek((t) => t + (elapsed / 60000) * rate);
    }, 500);
    return () => clearInterval(id);
  }, [playing, enabled, rate]);
  return { time, seek, rate, speed, play, playing, runs };
}
export function Playback({
  state,
  hi,
}: {
  state: ReturnType<typeof useSimulation>;
  hi: boolean;
}) {
  const { time, seek, rate, speed, play, playing } = state;
  const day = Math.floor(time / 1440);
  return (
    <div className="playback">
      <b>
        {hi ? "समय सारणी सिमुलेशन" : "Timetable simulation"} · {clock(time)} IST
      </b>
      <input
        type="date"
        aria-label="Simulation date"
        value={date(day)}
        onChange={(e) => {
          if (e.target.value)
            seek(Date.parse(e.target.value) / 60000 + (time % 1440));
        }}
      />
      <Slider
        aria-label="Simulation time"
        value={[Math.floor(time % 1440)]}
        max={1439}
        onValueChange={(v) => seek(day * 1440 + v[0])}
      />
      <div>
        <button
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => play(!playing)}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        {[1, 10, 60, 300].map((r) => (
          <button key={r} aria-pressed={rate === r} onClick={() => speed(r)}>
            {r}×
          </button>
        ))}
        <button
          aria-label="Reset simulation"
          onClick={() => seek(Date.now() / 60000 + 330)}
        >
          <RotateCcw />
        </button>
      </div>
      <small>
        {hi
          ? "पुराना समय, रोज़ चलने की धारणा"
          : "Archive · assumes daily operation. No live fixes."}
      </small>
    </div>
  );
}
