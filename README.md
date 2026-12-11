# Tree Inventory and Monitoring System

Final project for **Web Systems and Technologies 1**. A web app for recording, monitoring, and mapping the trees in forest plots, built with plain HTML, CSS, and JavaScript on a Supabase (Postgres) database.

> The tree records in the demo are **generated sample data**, not real field measurements. Species origin, regions, and descriptions are general reference information and should be verified before real use.

## Features

- **Accounts:** sign up, sign in, and reset a forgotten password by email
- **Tree records:** add, edit, and delete trees (species, plot, DBH, height, health status, date, notes)
- **Search and filters:** by species, plot, health status, and origin (native or non-native), with pagination
- **Species details panel:** click a species to see its photo and a short description
- **Dashboard:** summary cards, a trees-per-species chart, a health status chart, and a species range map with its own filters and paginated species list
- **Admin page:** add, edit, and delete species and plots (admins only)
- **Change history:** every add, edit, and delete is recorded automatically (admins only)
- **Roles and security:** users edit only their own trees; admins manage everything; rules are enforced in the database with Row Level Security

## Tech stack

| Part | Technology |
|---|---|
| Front end | HTML, CSS, JavaScript (no framework) |
| Back end and database | Supabase: Auth, Postgres, Row Level Security, triggers |
| Charts | Chart.js |
| Map | Leaflet with OpenStreetMap tiles |
| Species photos | Wikipedia REST API (or an image URL set by an admin) |
| Fonts | Bricolage Grotesque and Hanken Grotesk (Google Fonts) |

## Project structure

```
tree-inventory/
├── index.html        login, sign up, forgot password
├── reset.html        choose a new password
├── trees.html        tree table, filters, species details panel
├── dashboard.html    cards, charts, species range map
├── admin.html        manage species and plots (admins)
├── history.html      change history (admins)
├── css/style.css
├── img/forest.svg    login background
├── js/               supabase.js, auth.js, reset.js, trees.js, dashboard.js, admin.js, history.js
└── sql/              schema.sql, seed.sql, and the other .sql scripts
```

## Database

```mermaid
erDiagram
    species ||--o{ trees : "species_id"
    plots ||--o{ trees : "plot_id"
    profiles {
        uuid id PK
        text full_name
        text role
    }
    species {
        bigint id PK
        text common_name
        text scientific_name
        text origin
        text regions
        text description
        text image_url
    }
    plots {
        bigint id PK
        text name
        text location
    }
    trees {
        bigint id PK
        bigint species_id FK
        bigint plot_id FK
        numeric dbh_cm
        numeric height_m
        text health_status
        date date_recorded
        text notes
        uuid recorded_by
    }
    audit_log {
        bigint id PK
        timestamptz changed_at
        text user_email
        text table_name
        text action
        jsonb old_data
        jsonb new_data
    }
```

`profiles.id` and `trees.recorded_by` point to the Supabase login user (`auth.users`). `audit_log` is filled automatically by database triggers on `trees`, `species`, and `plots`. A standalone picture is in `database-diagram.svg`.

## Setup

1. **Create a Supabase project** at supabase.com.
2. **Run the SQL scripts** in the Supabase SQL Editor, in this order:
   1. `schema.sql` (tables, sign-up trigger, base security rules)
   2. `seed.sql` (sample species, plots, and 40 trees; run on empty tables)
   3. `more-species-and-plots.sql` (extra sample species and plots)
   4. `species-origin-and-regions.sql` (native/non-native and regions)
   5. `species-details.sql` (descriptions and image URL column)
   6. Create your account in the app (step 5 below), then run `admin-policies.sql` with `YOUR-USER-ID` replaced by your user ID from **Authentication → Users**. This makes you an admin.
   7. `history.sql` (change history)
3. **Authentication settings:** keep the Email provider on. For development, turn off **Confirm email**. Under **URL Configuration**, add `http://127.0.0.1:5500/reset.html` to the Redirect URLs.
4. **Add your keys** to `js/supabase.js`: the Project URL and the publishable (anon) key from **Project Settings → API Keys**. Never use the secret or service_role key in this project.
5. **Run the app** with the VS Code Live Server extension: right-click `index.html`, choose **Open with Live Server**, then create an account.

## Roles

| | Regular user | Admin |
|---|---|---|
| View trees, species, plots | Yes | Yes |
| Add trees | Yes | Yes |
| Edit or delete trees | Only their own | Any tree |
| Manage species and plots | No | Yes |
| View change history | No | Yes |

## Known limitations

- Supabase's built-in email sender allows about 2 emails per hour, which also limits password reset emails. A custom email provider removes this limit.
- The species map shows approximate island-group regions, not exact ranges.
- Photos come from Wikipedia and need an internet connection; license details are on each Wikipedia page.

## Possible future work

Photo upload for each tree, CSV export, growth history per tree, and hosting the app online.

## Credits

Supabase, Chart.js, Leaflet, OpenStreetMap contributors, Wikipedia, and Google Fonts. Development assistance: Claude (Anthropic) helped write and debug the code and documentation.