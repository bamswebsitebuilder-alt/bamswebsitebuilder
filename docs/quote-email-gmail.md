# Connect the quote sign-in reminder to BAM Gmail

Quote notifications use the Gmail API from bamswebsitebuilder@gmail.com only. They are triggered by a verified administrator reviewing the email for a specific issued quote and confirming Send. They do not fire at issue, during preview testing, or when a draft is saved. The message body contains the sign-in link. The PDF attachment contains the issued quote and its terms, and is addressed only to the verified quote recipient. Acceptance still takes place in the portal.

## Production setup

1. In the authorized Google Cloud project, enable the Gmail API. Configure the OAuth app for this private admin workflow and a client that can authorize the BAM Gmail account. Request the single scope `https://www.googleapis.com/auth/gmail.send` only. An external app in Testing generally issues Gmail refresh tokens valid for only seven days. Complete the applicable Google consent and verification requirements for ongoing production use.
2. Authorize the OAuth client as bamswebsitebuilder@gmail.com with offline access. Save the client ID, client secret and resulting refresh token as sensitive values in the BAM Vercel project's **Production** environment: `GMAIL_QUOTE_CLIENT_ID`, `GMAIL_QUOTE_CLIENT_SECRET` and `GMAIL_QUOTE_REFRESH_TOKEN`. Follow the Google OAuth documentation. Never enter secrets in this repository, logs or chat.
3. Redeploy and verify a controlled notification to a BAM-owned test recipient before sending a client reminder. No preview deployment has permission to send. Valid production Firestore federation/account configuration is also required for the send reservation.
4. Missing or rejected authorization fails closed and shows the existing email-app draft fallback. A request accepted by Gmail is not necessarily delivered to an inbox. If the result is uncertain, check the Gmail Sent folder before sending manually. The site keeps a server-only reservation for each quote so overlapping clicks or transport timeouts do not send duplicates. No provider token, message body or recipient is stored in the reservation.

References: https://developers.google.com/workspace/gmail/api/auth/web-server and https://developers.google.com/workspace/gmail/api/auth/scopes
