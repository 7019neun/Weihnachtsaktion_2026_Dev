/* The arcade games that run as whole HTML documents (in a srcdoc frame, see scenes/garage/arcade.js).
   The files live in assets/arcade/; the build inlines them as text. */
import huzzle from '../../assets/arcade/huzzle.html';
import land from '../../assets/arcade/land.html';
import birds from '../../assets/arcade/birds.html';
import klanghaus from '../../assets/arcade/klanghaus.html';
import pong from '../../assets/arcade/pong.html';
import freekick from '../../assets/arcade/freekick.html';

export const ARCADE_DOCS = { huzzle, land, birds, klanghaus, pong, freekick };
