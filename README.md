# Chore Spark

## Phase 1: Research Phase

### Information Gathering
Information was gathered from official documentation and guides covering the Google Gemini API, Supabase (PostgreSQL database and authentication), Nginx reverse proxy setup, Certbot SSL certificates, and AWS EC2 Linux hosting.

### Choice of Tools and Technologies
* **AI-Assisted Development:** Lovable (used to scaffold the initial UI and fullstack project structure).
* **Frontend & Backend:** React, TypeScript, TanStack Start, Vite, and Node.js.
* **Database & Auth:** Supabase (PostgreSQL, email/password login, and Google OAuth) with household roles (`admin`, `adult`, `child`).
* **Generative AI:** Google Gemini API (`gemini-3.5-flash-lite`) for the household chore assistant and real-time language translation.
* **Cloud Hosting & Web Server:** AWS EC2 (`eu-north-1`, Amazon Linux), Nginx reverse proxy, Certbot + `sslip.io` (HTTPS), and Linux `systemd`.
* **Version Control:** Git and GitHub.

### Planning the Work
The project was divided into four clear phases:
1. Define the app's purpose and how Generative AI adds practical value.
2. Build the core features (user accounts, chores, points, rewards, and AI functions).
3. Deploy the application to an AWS EC2 server with a Level 3 web server setup and connect the Gemini API directly.
4. Test the live application, fix bugs, and push the final code to GitHub.

### Problems and Solutions (Research)
* **Problem:** Unclear how to make Generative AI a central feature rather than a minor extra.
  **Solution:** Broke the goal down into specific household tasks where AI saves time—generating tailored chore lists, suggesting 3 quick 10-minute chores, balancing points, and translating custom chores across languages.
* **Problem:** No custom domain was available, while Google OAuth requires HTTPS.
  **Solution:** Researched wildcard DNS options and chose `sslip.io` combined with Nginx and Certbot to get a valid Let's Encrypt SSL certificate for the AWS server IP.

---

## Phase 2: Implementation

### How the Work Started
The project began by creating the initial layout for **Chore Spark** in Lovable, connecting it to GitHub for version control, and setting up a Supabase project for database storage and user authentication.

### Project Structure and Initial Parts
The application was built in modular parts:
* **Authentication & Roles (Created First):** Configured Supabase login (email and Google OAuth) and household role permissions (`admin`, `adult`, `child`).
* **Chores & Rewards System:** Built the views for creating chores, earning points upon completion, and redeeming rewards.
* **Server-Side AI Modules:** Separated AI logic into server files (`assistant.server.ts` and `chore-translation.server.ts`) so the secret `GEMINI_API_KEY` stays protected on the server.

### Feature Development
Google Gemini (`gemini-3.5-flash-lite`) was integrated into two core features:
1. **AI Household Assistant:** Generates starter chores based on the household, recommends 3 chores based on available time, balances point values, classifies rooms, and suggests rewards.
2. **Automatic Chore Translation:** Translates user-created chores across five languages (English, Swedish, Spanish, French, and German) when switching UI language.

### Problems and Solutions (Implementation)
* **Problem:** The initial code used Lovable's internal AI gateway (`@lovable.dev/ai-gateway` and `LOVABLE_API_KEY`), which does not work outside Lovable on AWS.
  **Solution:** Rewrote `assistant.server.ts` and `chore-translation.server.ts` to make direct REST API calls (`fetch`) to Google's Gemini API using `GEMINI_API_KEY`.
* **Problem:** The translation feature initially returned a `Gemini HTTP 404` error.
  **Solution:** Checked server logs, found an incorrect Gemini model name in the translation file, and updated it to `gemini-3.5-flash-lite`.

---

## Phase 3: Completion and Improvement

### Completing and Deploying the Project
The application was deployed on AWS EC2 (`/opt/chore-spark-reward-club`) using a **Level 3 web server setup**:
* Built the production Node.js server (`NITRO_PRESET=node-server npm run build`).
* Configured Nginx as a reverse proxy forwarding traffic to `127.0.0.1:3000`.
* Enabled HTTPS via Certbot and `sslip.io` at `https://13-51-109-25.sslip.io`.
* Created a `systemd` service (`chore-planner.service`) so the app runs automatically in the background.

### Testing the Entire Solution
The live deployment was tested in the browser:
* Verified user registration, Google OAuth login, and household role permissions.
* Tested the AI assistant (such as generating 3 chores for 10 minutes) and verified automatic translation between Swedish and English.
* Checked service status and logs on AWS using `systemctl status` and `journalctl`.

### Improvements, Optimization, and Publishing
* Restricted the AWS Security Group firewall to ports 22 (SSH), 80 (HTTP), and 443 (HTTPS), keeping port 3000 internal behind Nginx.
* Kept secret keys in `.env` (excluded via `.gitignore`) and pushed all final updates to GitHub (`main` branch).

### Problems and Solutions (Completion)
* **Problem:** Google OAuth worked during testing but failed on the live AWS URL due to mismatched callback addresses.
  **Solution:** Added `https://13-51-109-25.sslip.io` to the authorized redirect URLs in Supabase and Google Cloud Console.
* **Problem:** Updated `.env` values did not apply immediately on the live server, and the free Gemini API occasionally returned `HTTP 503` (overloaded) errors.
  **Solution:** Restarted `chore-planner.service` via `systemd` to reload environment variables, and confirmed via logs that `503` responses were temporary free-tier traffic limits that succeed on retry.

---

## Phase 4: Problems and Solutions (Summary)

* **Problem:** Platform-specific AI gateway (`LOVABLE_API_KEY`) failed in AWS production.
  **Solution:** Replaced it with direct REST calls to Google's Gemini API using `GEMINI_API_KEY`.
* **Problem:** Google OAuth failed on AWS due to missing HTTPS and redirect configuration.
  **Solution:** Configured `sslip.io`, Nginx, and Certbot for HTTPS and updated callback URLs in Supabase and Google Cloud.
* **Problem:** Chore translation returned `HTTP 404` due to a wrong model identifier.
  **Solution:** Updated the endpoint to `gemini-3.5-flash-lite` and rebuilt the server.
* **Problem:** Environment variable edits were not loaded by the running app.
  **Solution:** Restarted the `systemd` background service (`chore-planner.service`).
* **Problem:** Temporary `HTTP 503` overload errors from the free Gemini API.
  **Solution:** Verified via testing that retrying resolves the error and noted automatic retries as a future improvement.

---

## Conclusion

This project resulted in a live, cloud-hosted Generative AI web application (**Chore Spark**) deployed on AWS EC2 with a Level 3 web server setup (Nginx, HTTPS via Certbot/`sslip.io`, and `systemd`), Supabase database and authentication, Google Gemini integration, and GitHub version control. Through this work, I gained practical experience in fullstack architecture, external REST API integration, Linux server administration on AWS, reverse proxy and SSL configuration, and systematic log-based troubleshooting.

In the future, the solution can be improved by adding automatic retry logic in the code for temporary Gemini `503` errors, automating deployments from GitHub to AWS, and adding Progressive Web App (PWA) support for mobile devices.
