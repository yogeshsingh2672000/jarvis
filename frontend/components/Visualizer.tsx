"use client";

import { VisualizerState } from "@/lib/types";

type Props = {
  state: VisualizerState;
};

export function Visualizer({ state }: Props) {
  return (
    <div className={`visualizer visualizer-${state}`}>
      <div className="visualizer-ring visualizer-ring-outer" />
      <div className="visualizer-ring visualizer-ring-middle" />
      <div className="visualizer-core">
        <span>{state.toUpperCase()}</span>
      </div>
    </div>
  );
}
