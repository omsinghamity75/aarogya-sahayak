Aarogya Sahayak — Community Health Support Portal

> *Swasth Samaj, Swasth Bharat* 🏥  
> A mini web application for community healthcare support.



Motivation

While researching healthcare accessibility in Bihar, I noticed that most community clinics struggle with three basic problems — overcrowded reception desks, no easy way for patients to get quick answers, and no structured process for volunteer registration. I wanted to build something simple that addresses all three without requiring patients to download an app or navigate a complex portal.



What I Built

A three-tab React web app that acts as a digital front desk for a community health clinic.

Home
Landing page with clinic overview, key stats, list of services, and contact information. Designed to give a first-time visitor all the information they need in under 10 seconds.

Register
A multi-role registration form supporting three types of users:

- Patient — submits chief complaint, district, and contact details. Can mark BPL card eligibility for free services.
- Volunteer — submits skills and available days so the clinic can match them to departments.
- Caregiver — submits patient details and the type of support required.

The form text area label and placeholder dynamically change based on the selected role. Basic validation is included — the form cannot be submitted without consent.

Chatbot (Sahayak Bot)
An AI-powered FAQ assistant that answers common questions about the clinic — services, visiting hours, appointment booking, costs, and volunteering. It responds in Hindi or English based on what the user types. Built using the Anthropic Claude API with a scoped system prompt to prevent hallucination and keep responses clinic-specific.



Tech Stack

| Layer | Technology |
| Frontend | React.js (functional components, hooks) |
| Styling | Inline CSS with CSS variables — no external UI library |
| AI layer | Anthropic Claude API |
| Icons | Tabler Icons (webfont via CDN) |
| Build tool | Create React App |



Project Structure


src/
└── App.jsx          # All components in a single file (prototype structure)
                     # Includes: Home, Register form, Chatbot, helper components

public/
└── index.html       # Tabler icon CDN link added here



Author

**Om Singh**  
Final year B.Tech — Computer Science & Engineering (Data Science)  
GitHub: [@omsinghamity75](https://github.com/omsinghamity75)
