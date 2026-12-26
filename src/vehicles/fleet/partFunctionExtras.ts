/** Additional plain-language engineering descriptions for exterior trim and aero micro-detail. */
export const EXTRA_PRECISE: { pattern: RegExp; functionText: string }[] = [
  { pattern: /\bbonnet aero vent\b|\bbonnet vent (rail|louver)\b/, functionText: 'Louvered front clamshell duct that vents high-pressure air out of the front radiator bay to reduce front-end lift.' },
  { pattern: /\ba pillar windscreen trim\b/, functionText: 'Flush dark seal framing the left and right windscreen edges to guide rainwater clear of the side glass and cut wind noise.' },
  { pattern: /\bfuel filler flap\b/, functionText: 'Flush hinged cover protecting the fuel filler neck on the rear quarter panel.' },
  { pattern: /\bcharging port flap\b/, functionText: 'Flush hinged door concealing the high-voltage charging inlet on the rear quarter panel.' },
  { pattern: /\bside air intake vane\b/, functionText: 'Shaped horizontal strake inside the side air duct that splits and guides cooling air smoothly toward the radiators or engine bay.' },
  { pattern: /\bintake runner\b/, functionText: 'Tuned duct carrying air from the central plenum into an individual cylinder intake port.' },
  { pattern: /\bfuel rail\b/, functionText: 'Pressurised manifold distributing fuel evenly to each injector along the cylinder bank.' },
  { pattern: /\boil filler cap\b/, functionText: 'Sealed cap on top of the cam cover providing access for engine oil top-ups and servicing.' },
  { pattern: /\bserpentine accessory belt\b/, functionText: 'Multi-rib drive belt transferring rotation from the crankshaft pulley to the water pump and alternator.' },
  { pattern: /\bintercooler charge pipe\b/, functionText: 'Sealed duct routing compressed air from the turbocharger outlet toward the intercooler and intake plenum.' },
  { pattern: /\bturbocharger wastegate actuator\b/, functionText: 'Regulates exhaust bypass pressure to hold turbocharger boost within safe operating limits.' },
  { pattern: /\bbattery cooling busbar\b/, functionText: 'Rigid high-voltage conductor and thermal rail linking battery modules across the floor pack.' },
  { pattern: /\bsuspension top mount\b/, functionText: 'Bearing plate anchoring the top of the coilover damper and spring cleanly to the chassis tower.' },
  { pattern: /\bflexible brake hose\b/, functionText: 'Braided hydraulic line allowing the brake caliper to move with steering and suspension travel.' },
  { pattern: /\bwing mounting bracket\b/, functionText: 'Machined decklid foot plate spreading rear wing downforce loads evenly into the rear bodywork.' },
  { pattern: /\bfront aero canard\b/, functionText: 'Small corner dive plane turning incoming air upward to build front downforce and steer wheel wake outward.' },
];
