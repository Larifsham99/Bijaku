import React from 'react';
import { Composition } from 'remotion';
import { Iklan2 } from './Iklan2';
import { FPS, TOTAL, sec } from './timeline';
export const Root: React.FC = () => (
  <Composition id="Iklan2" component={Iklan2} durationInFrames={sec(TOTAL)} fps={FPS} width={1080} height={1920} />
);
