// Every video ("composition") in this project is registered here.
// New shorts get their own <Composition> next to BridgeShort (see .claude/skills/cartoon-3d-short/SKILL.md, step 4).
import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { BridgeShort as DancingPlague, BRIDGE_FRAMES as DANCING_FRAMES } from "./videos/dancing/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="DancingPlague" component={DancingPlague} durationInFrames={DANCING_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
