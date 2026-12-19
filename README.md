# Nusantara Indah Property

[Live website](https://nusantaraindahproperty.my.id/) · [Case study](https://risasdaud.vercel.app/case-study) · [Original static site](https://github.com/risasdi/nusantara-indah-property)

Home buyers can compare properties, ask NIRA about a listing and request a consultation. The sales team can follow up on inquiries in the CRM, while the marketing team can see which campaigns brought visitors to the site.

![Nusantara Indah Property website preview](https://raw.githubusercontent.com/risasdi/personal-portfolio/e9a13648de04f1d1abafd50dec3a25ff76cf2473/docs/assets/nusantaraindahproperty-preview.png)

## How the platform works

| Area | Implementation |
| --- | --- |
| Property search | The [catalogue](lib/properties.ts) supplies listings for [search](app/search/page.tsx) and [property detail pages](app/properti/). Buyers can also read about [KPR mortgage financing](app/kpr/page.tsx). |
| NIRA assistant | The [chat endpoint](app/api/chat/route.ts) gives Gemini the property catalogue, contact information, promotions and FAQs to answer buyer questions in Indonesian. |
| Sales follow-up | The [consultation endpoint](app/api/leads/route.ts) validates submissions and writes leads to Supabase. The sales team reviews them in the [CRM](app/admin/leads/page.tsx). |
| Administration | Staff manage listings, leads, team members and site settings. [Role permissions](lib/rbac.ts) distinguish sales, marketing and administrative access. |
| Campaign tracking | [Analytics](lib/analytics.ts) keeps UTM source, medium and campaign in the browser session. [Meta Pixel](lib/meta-pixel.ts) supports campaign event tracking. |

A WhatsApp click measures intent to contact the team. It cannot confirm that the visitor sent a message or bought a property.

## Technology

- **Web application** — Next.js 16, React 19, TypeScript and Tailwind CSS 4
- **Data and authentication** — Supabase, PostgreSQL and role-based access control
- **AI and reporting** — Google Gemini API, Recharts and Meta Pixel

## Local development

Use Node.js and npm. Install the dependencies from the lockfile with `npm ci`.

Create an untracked `.env.local` file in the project root. Supply your own development credentials.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=
NEXT_PUBLIC_META_PIXEL_ID=
```

- Configure the Supabase URL and anonymous key for the site. Keep the service role and Gemini API keys on the server.
- Set the Gemini API key to use NIRA. The model override is optional. Leave the Pixel ID empty when testing without Meta tracking.
- Use a development database with the application schema already in place. The [migrations](supabase/migrations/) update existing tables, including `properties`, `leads`, `profiles`, `site_settings` and `analytics_events`. They do not create a complete database from scratch. Review the [property seed data](supabase/seed.sql) before importing it.

Run `npm run dev` and open [localhost:3000](http://localhost:3000/).

## Checks and deployment

Run `npm run lint` and `npm run build`. To preview the production build locally, run `npm start`. Deploy to an environment that supports the server routes for chat, leads and admin operations. Configure the environment variables there before building.

## My role

I built the website, CRM dashboard and NIRA integration. I also ran Meta Ads and used campaign tags to trace WhatsApp clicks back to landing pages.

[Risas Daud Ibrahim](https://github.com/risasdi) · [Portfolio](https://risasdaud.vercel.app/)
