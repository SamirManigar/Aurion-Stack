// src/app/api/video-proxy/route.ts - Dual Auth & Range Support
import { google } from 'googleapis';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function getDriveClient() {
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY;

  if (clientEmail && privateKey) {
    const auth = new google.auth.JWT({
      email: clientEmail,
      key: privateKey.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/drive', 'https://www.googleapis.com/auth/drive.readonly'],
    });
    return google.drive({ version: 'v3', auth });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (clientId && clientSecret && refreshToken) {
    const auth = new google.auth.OAuth2(clientId, clientSecret);
    auth.setCredentials({ refresh_token: refreshToken });
    return google.drive({ version: 'v3', auth });
  }

  return null;
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url');

  if (!url) {
    return new NextResponse('Missing URL parameter', { status: 400 });
  }

  try {
    const idMatch = url.match(/(?:id=|\/d\/|\/file\/d\/)([\w-]+)/);
    const fileId = idMatch ? idMatch[1] : null;

    if (!fileId) {
      return new NextResponse('Invalid Google Drive URL format', { status: 400 });
    }

    const drive = getDriveClient();
    if (!drive) {
      return new NextResponse('Google Drive credentials not configured', { status: 500 });
    }

    // Get file metadata first
    let fileMetadata;
    try {
      const metadataResponse = await drive.files.get({
        fileId,
        fields: 'name, mimeType, size',
        supportsAllDrives: true,
      });
      fileMetadata = metadataResponse.data;
    } catch (metaError: any) {
      console.error('File metadata error:', metaError?.message || metaError);
      return new NextResponse('File not accessible or does not exist', { status: 404 });
    }

    const rangeHeader = req.headers.get('range');
    const requestOptions: any = { responseType: 'stream' };
    if (rangeHeader) {
      requestOptions.headers = { Range: rangeHeader };
    }

    // Fetch the actual file stream
    const response = await drive.files.get(
      {
        fileId,
        alt: 'media',
        supportsAllDrives: true,
      },
      requestOptions
    );

    const headers = new Headers();
    headers.set('Content-Type', fileMetadata.mimeType || 'video/mp4');
    headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
    headers.set('Access-Control-Allow-Origin', '*');
    headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Range');
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Cache-Control', 'public, max-age=3600');

    if (fileMetadata.size) {
      headers.set('Content-Length', fileMetadata.size);
    }

    const status = rangeHeader ? 206 : 200;
    return new NextResponse(response.data as any, {
      status,
      headers,
    });

  } catch (error: any) {
    console.error('Video Proxy Error:', error);

    if (error.code === 403 || error.status === 403) {
      return new NextResponse('Access denied - Check Drive permissions', { status: 403 });
    }

    if (error.code === 404 || error.status === 404) {
      return new NextResponse('Video file not found', { status: 404 });
    }

    return new NextResponse(
      JSON.stringify({
        error: 'Proxy failed',
        details: error.message,
        code: error.code || error.status,
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Range',
    },
  });
}