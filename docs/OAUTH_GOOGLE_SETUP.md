# Google OAuth 2.0 sign-in

The application uses Firebase Authentication as the Google OAuth 2.0 client and
keeps the application session in its own secure, HTTP-only cookie. Firebase only
handles the Google redirect and ID token; the backend verifies the token before
looking up or creating the local user and applying the local role.

## Configuration

Set these values in the deployment `.env` (never commit the file):

```text
FIREBASE_API_KEY=the_firebase_web_app_api_key
FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
FIREBASE_PROJECT_ID=your-project-id
GOOGLE_ALLOWED_DOMAIN=school.example
```

`GOOGLE_ALLOWED_DOMAIN` is optional during development. For the school deployment,
set it to the institution's email domain so verified personal Google accounts are
not accepted accidentally. The Firebase web API key is a client identifier, but
the `.env` file still stays private because it contains other server secrets.

In the Firebase project, enable Google as a sign-in provider and add the actual
school hostname to the provider's authorized domains. The site must be served from
that same hostname for the redirect to return to the application.

## What the application verifies

1. The frontend loads `/api/config/firebase`; if required values are absent, the
   Google button remains disabled and password login continues to work.
2. Google redirect completion obtains a Firebase ID token and sends it over HTTPS
   to `/api/auth/firebase`.
3. The backend verifies the token with Firebase Identity Toolkit, requires a
   verified email and the `google.com` provider, and applies the optional domain
   restriction.
4. Existing users are matched by Firebase UID or email. New Google users receive
   the least-privileged `student_researcher` role; faculty and admin roles must be
   assigned by an administrator through the normal local account controls.
5. The backend creates the same local session and CSRF cookie used by password
   login. A rejected token never creates a user or session. Google sign-in is
   restricted to `student_researcher`: new Google users receive that role, while
   existing faculty/admin accounts must use username/password login.

## Deployment check

Use an authorized school Google account and confirm:

- the button is enabled and the Google account picker opens;
- a successful redirect opens the dashboard with the expected user name and role;
- signing out revokes the local session and returns to the login screen;
- a non-school account is rejected when `GOOGLE_ALLOWED_DOMAIN` is set;
- the user can access only the views permitted by the assigned local role.

If the browser reports `auth/internal-error`, `auth/unauthorized-domain`, or
`auth/operation-not-allowed`, check the Firebase project before changing the
application code: enable the Google provider, add the exact hostname (including
`localhost` for local testing) under Authorized domains, and confirm that the web
app's API key belongs to the same Firebase project as `FIREBASE_PROJECT_ID`. The
login uses redirect first so it does not remain waiting for a blocked or hidden
popup; popup is only a fallback for environments that do not support redirect.

If `auth/internal-error` continues after those checks, disable Google in the
Firebase provider settings, save, then enable it and save again. In Google Cloud
Console, confirm that the Firebase web OAuth client exists and that the Browser
API key has the Identity Toolkit/Firebase Authentication API allowed. For a
localhost test, any HTTP-referrer restriction on that key must allow
`http://localhost:8000/*`.

The application CSP explicitly allows Firebase's required Google API loader at
`https://apis.google.com/js/api.js`; if a reverse proxy replaces the CSP header,
it must preserve that script source and the Firebase/Google frame and connection
sources.

Automated checks already passed for configuration loading, enabled button,
redirect start, browser error-free rendering, invalid-token rejection, and the
`/api/health/ready` Google provider status. The final successful sign-in requires a
real authorized Google account and should be performed in the school deployment.

Google sign-in does not use OpenAI and does not incur AI credits. Firebase's own
project limits and policies still apply; no paid Firebase feature is required by
this integration.
