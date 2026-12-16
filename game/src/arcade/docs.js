/* The arcade games that run as whole HTML documents (in a srcdoc frame, see scenes/garage/arcade.js).
   The files live in assets/arcade/; the build inlines them as text. */
/* (Dec 16) only Klangi Birds is left; Huzzle, Klangerfinder Land, Klanghaus, Pong and Free Kick were taken out. */
import birds from '../../assets/arcade/birds.html';

export const ARCADE_DOCS = { birds };
