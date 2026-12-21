Location video
==============
To show the hotel location video, copy the MP4 or WebM file here, for example
public/media/location.mp4, then set VIDEO_URL=/media/location.mp4 in .env
(or in Cloudflare Pages environment variables) and run npm run build.

Keep the file small (about 720p, under 30 MB) so it loads quickly on mobile.
Alternatively, upload the video to YouTube or Vimeo and set VIDEO_URL to its
embed address.
