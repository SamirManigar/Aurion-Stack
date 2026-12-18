// src/app/api/ai/align/route.ts - Smart Align API Endpoint
import { NextResponse } from 'next/server';
import { executeSmartAlignment } from '@/core/align/smartSyncEngine';

export const maxDuration = 300; // 5 minutes max processing time

export async function POST(req: Request) {
    try {
        const { videoUrl, videoDuration, audioUrl, scriptText } = await req.json();

        if (!videoUrl || !audioUrl || !scriptText) {
            return NextResponse.json(
                { error: 'Missing required parameters', type: 'missing_data' },
                { status: 400 }
            );
        }

        if (!videoDuration || videoDuration <= 0) {
            return NextResponse.json(
                { error: 'Invalid video duration', type: 'invalid_duration' },
                { status: 400 }
            );
        }

        console.log(`🎬 Smart Align request: video=${videoDuration}s`);

        // Execute smart alignment
        const result = await executeSmartAlignment(
            videoUrl,
            videoDuration,
            audioUrl,
            scriptText,
            (message, percent) => {
                console.log(`[${percent}%] ${message}`);
            }
        );

        return NextResponse.json({
            success: true,
            ...result
        });

    } catch (error: any) {
        console.error('Smart Align Error:', error);

        return NextResponse.json(
            {
                error: error?.message || 'Failed to align audio and video',
                type: 'alignment_failed',
                details: error?.stack
            },
            { status: 500 }
        );
    }
}
