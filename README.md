# Kinetic Plus

Website for Kinetic Plus, a chemical engineering peer-tutoring service for UiTM students. It is plain HTML, CSS and JavaScript, so there is no build step. Vercel serves the files as they are.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | Home: why us vs AI, tutor matching, courses, plans, progress chart, reviews, FAQ, registration |
| `tutor.html` | Tutor application with position, qualification, free times and qualification file upload |
| `privacy.html`, `terms.html` | Templates. Fill in every `[bracketed]` value |
| `config.js` | Settings: WhatsApp number, form endpoints, upload limit, FKK email domain |
| `script.js` | Home page logic: FKK mode, course search, chart, registration form |
| `availability.js` | Free-time picker shared by both forms |
| `tutor.js` | Tutor form logic |

## FKK free trial mode

The "FKK free trial" button switches the page to FKK mode. It shows the same interface, but every price is replaced with "Free", and registration asks for a UiTM student email. To open the site straight in FKK mode, add `?fkk=1` to the link, for example `https://kinetic-plus.vercel.app/?fkk=1`.

## Forms

While `FORM_ENDPOINT` and `TUTOR_FORM_ENDPOINT` in `config.js` are empty, both forms run in demo mode. They check the answers and show a message, but send nothing. To receive registrations, create a form at formspree.io and paste its endpoint. The tutor form uploads a file, which needs a form service plan that accepts files.

## Reviews and grades

- **Grades:** students type their quiz scores under "Watch your grades go up", and the chart updates straight away. Scores are saved only in that student's browser (localStorage). Nothing is sent to a server.
- **Reviews:** the "Write a review" form sends reviews to `/api/reviews`, a Vercel function that saves them in an Upstash Redis database. New reviews wait as "pending". Approve them at `/admin`, and they then show on the home page with the average rating. Sample reviews show until the first one is approved.

### Turn on reviews (one time)

1. In Vercel, open the project and go to **Storage**. Click **Create Database**, choose **Upstash for Redis** (free plan) and connect it to this project. Vercel adds the database variables for you.
2. In **Settings**, then **Environment Variables**, add `ADMIN_KEY` with a long random password, at least 20 characters. Only people who know it can approve reviews.
3. In **Deployments**, redeploy the latest deployment so the new variables are picked up.
4. Open `/admin`, enter the admin key, and approve reviews.

Until this is done, the review form says it isn't connected yet, and the sample reviews stay up.

## Deploy

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New**, then **Project**, and import the repository. Leave the framework preset as **Other** with no build command.
3. Every push to `main` redeploys the site automatically.

## Design credits

- Design rules and checks came from the UI UX Pro Max skill: page structure, chart guidance, a segmented-control pattern and the accessibility checklist.
- Rebuilt in plain HTML, CSS and JavaScript from two 21st.dev components:
  - "Pricing Toggle" from Caliper UI gave the sliding Standard / FKK switch and the rolling price digits.
  - "Icon Feature Grid" gave the "Why us" icon cards and their staggered entrance.

## Before launch

- Replace the sample reviews and the example progress data with real ones, with students' permission.
- Set the real WhatsApp number, email and Instagram.
- Only claim a UiTM collaboration once an MOA or MOU is signed.
