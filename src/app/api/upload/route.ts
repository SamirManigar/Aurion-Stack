import { NextResponse } from 'next/server';
import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';

const DOWNLOAD_DIR = path.join(process.cwd(), 'public', 'downloads');
if (!fs.existsSync(DOWNLOAD_DIR)) {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
}

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const localOnlyQuery = url.searchParams.get('localOnly') === '1';

    const formData = await req.formData();
    const file = formData.get('file') as File;
    const localOnlyField = formData.get('localOnly') === 'true' || formData.get('localOnly') === '1';
    const localOnly = localOnlyQuery || localOnlyField;

    if (!file) {
      return NextResponse.json({ error: 'No file found' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // 1. Always save locally first to guarantee an instant streamable URL
    const safeName = `${Date.now()}_${path.basename(file.name || 'uploaded_video.mp4').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const localFilePath = path.join(DOWNLOAD_DIR, safeName);
    fs.writeFileSync(localFilePath, buffer);
    const localUrl = `/api/file?f=${safeName}`;

    if (localOnly) {
      return NextResponse.json({
        url: localUrl,
        localUrl,
        source: 'local',
        fileName: file.name,
        size: buffer.length,
      });
    }

    // 2. Attempt Google Drive upload if OAuth credentials are present
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

    if (clientId && clientSecret && refreshToken && folderId) {
      try {
        const auth = new google.auth.OAuth2(clientId, clientSecret);
        auth.setCredentials({ refresh_token: refreshToken });
        const drive = google.drive({ version: 'v3', auth });

        const stream = new Readable();
        stream.push(buffer);
        stream.push(null);

        const response = await drive.files.create({
          requestBody: {
            name: file.name,
            parents: [folderId],
          },
          media: {
            mimeType: file.type || 'video/mp4',
            body: stream,
          },
          fields: 'id',
        });

        if (response.data.id) {
          await drive.permissions.create({
            fileId: response.data.id,
            requestBody: {
              role: 'reader',
              type: 'anyone',
            },
          }).catch(() => {});

          return NextResponse.json({
            url: `https://drive.google.com/uc?export=view&id=${response.data.id}`,
            localUrl,
            source: 'drive',
          });
        }
      } catch (driveErr: any) {
        console.warn(`⚠️ Google Drive upload failed (${driveErr?.message || 'OAuth error'}). Using local storage fallback.`);
      }
    }

    // Return the local streamable URL
    return NextResponse.json({
      url: localUrl,
      source: 'local',
    });

  } catch (error: any) {
    console.error('Upload Error:', error);
    return NextResponse.json({ error: 'Upload Failed', details: error?.message }, { status: 500 });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
  });
}