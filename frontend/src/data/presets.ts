export interface ExamplePreset {
  id: string;
  label: string;
  tag: string;
  text: string;
}

export const EXAMPLE_PRESETS: ExamplePreset[] = [
  {
    id: "apple-site",
    label: "Apple-like Website",
    tag: "Web Dev",
    text: "Need a modern website, like Apple but fun. Simple one page, with a blog and shop. Need it ASAP. As discussed on call.",
  },
  {
    id: "logo-brand",
    label: "Startup Logo & Brand",
    tag: "Design",
    text: "Hey! Looking for a fresh, minimalist logo for my new AI coffee startup. Something like Stripe meets Blue Bottle. Make it pop! Need all files by next week so we can print packaging. Budget isn't huge, let's keep it lean.",
  },
  {
    id: "marketing-launch",
    label: "Product Launch Campaign",
    tag: "Marketing",
    text: "We're launching our B2B SaaS analytics tool next month and need a high-converting launch campaign across LinkedIn, email, and landing pages. Target is enterprise teams and early adopters. Should feel premium and viral. Let's sync on pricing after you share the first draft.",
  },
];
