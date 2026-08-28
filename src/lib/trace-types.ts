export type Label = "Sourced" | "Weakly Sourced" | "Untraceable";

export type TracedClaim = {
  claim: string;
  label: Label;
  sourceTitle?: string;
  sourceUrl?: string;
  reason: string;
};

export const SAMPLE_POST = `The Eiffel Tower was moved 40 meters to the left in 1974 to make room for a parking garage.
Mount Everest is the highest mountain above sea level, at 8,849 meters.
A new study shows that 97% of office workers now sleep at their desks on Fridays.
The Great Wall of China is visible to the naked eye from the surface of the Moon.
Coffee was first cultivated in Ethiopia before spreading through the Arabian Peninsula.`;
