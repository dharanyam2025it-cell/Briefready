export interface ExampleRequest {
  label: string
  text: string
}

export const EXAMPLE_REQUESTS: ExampleRequest[] = [
  {
    label: 'Vague E-Commerce',
    text: 'Build a modern e-commerce website ASAP.',
  },
  {
    label: 'Agency Redesign',
    text: 'We need a simple, professional, and attractive redesign of our B2B consulting website. It should be fast and user-friendly for enterprise leads. Let us know when you can launch — we need it ready soon. Please include a contact form and case studies section.',
  },
  {
    label: 'Multi-Requirement SaaS',
    text: 'Create a customer onboarding portal for small fitness studios with role-based logins for studio owners and trainers, class schedule management, and monthly CSV exports. Target launch is June 30, 2027. Our internal designer will provide Figma mockups and logo files. Budget is capped at $18,000. We also want it to feel modern and super fast.',
  },
]
