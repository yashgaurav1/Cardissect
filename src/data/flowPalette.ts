/** Shared color palette for schematic EngineeringFlows streamlines and FlowLegend dots. */
export interface FlowPalette {
  air: string;
  intake: string;
  power: string;
  cool: string;
  exhaust: string;
  brake: string;
  susp: string;
}

export function getFlowPalette(isLight: boolean): FlowPalette {
  return {
    air: isLight ? '#53626E' : '#A9BAC8',
    intake: isLight ? '#4C6573' : '#94BDD4',
    power: '#B08D57',
    cool: isLight ? '#4C6B6E' : '#8EB7BA',
    exhaust: isLight ? '#8A624A' : '#CFA084',
    brake: isLight ? '#8A3E2A' : '#D97B60',
    susp: isLight ? '#5C6450' : '#A9B896',
  };
}
