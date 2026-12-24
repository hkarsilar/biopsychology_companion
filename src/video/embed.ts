/**
 * The two addresses a video can have.
 *
 * The site never asks youtube.com for anything on its own: no thumbnail, no script, no cookie.
 * The embed address is used only after a reader presses Play, and it is the nocookie host,
 * which sets nothing until the video actually plays.
 */

/** The page on YouTube itself, for a reader who would rather watch it there */
export const watchUrl = (id: string): string => `https://www.youtube.com/watch?v=${id}`;

/** What the player loads into an iframe once Play is pressed */
export const embedUrl = (id: string): string => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&modestbranding=1`;
