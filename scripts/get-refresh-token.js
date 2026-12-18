const { google } = require('googleapis');
const http = require('http');
const url = require('url');
require('dotenv').config({ path: '.env.local' });

const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:3000/oauth2callback'
);

// Generate the url that will be used for the consent dialog
const authorizeUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/drive.file'],
    prompt: 'consent' // Force to get refresh token
});

console.log('\n🔐 Google Drive OAuth2 Token Generator\n');
console.log('Opening browser for authentication...\n');

// Create a local server to receive the OAuth callback
const server = http.createServer(async (req, res) => {
    try {
        if (req.url.indexOf('/oauth2callback') > -1) {
            const qs = new url.URL(req.url, 'http://localhost:3000').searchParams;
            const code = qs.get('code');

            res.end('✅ Authentication successful! You can close this window and return to the terminal.');

            // Exchange authorization code for tokens
            const { tokens } = await oauth2Client.getToken(code);

            console.log('\n✅ SUCCESS! Here is your new refresh token:\n');
            console.log('━'.repeat(60));
            console.log(tokens.refresh_token);
            console.log('━'.repeat(60));
            console.log('\n📝 Copy this token and update your .env.local file:');
            console.log(`GOOGLE_REFRESH_TOKEN="${tokens.refresh_token}"\n`);

            server.close();
            process.exit(0);
        }
    } catch (error) {
        console.error('❌ Error:', error);
        res.end('❌ Authentication failed. Check the terminal for details.');
        server.close();
        process.exit(1);
    }
}).listen(3000, async () => {
    // Open the browser automatically
    const open = (await import('open')).default;
    open(authorizeUrl, { wait: false }).then(() => {
        console.log(`If the browser doesn't open, visit this URL manually:\n${authorizeUrl}\n`);
    });
});
