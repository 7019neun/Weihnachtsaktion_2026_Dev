/* Mix levels of the game's audio, in one place (0..1, 1 = as delivered).
   The developer menu (Audio > Mixer and "This scene") changes them live; "Copy levels" puts the current values on the
   clipboard (and in the console), ready to paste over this table.

   BUSES     the mixer faders at start, and what "Reset mixer" goes back to (missing = 1)
   AMBIENCE  each scene's atmosphere (ambience/ke_amb_[scene].wav), on top of the ambience bus
   FX        each FX sound per scene (fx/ke_fx_[scene]_[name].wav), on top of the fx bus */
const BUSES = { ambience: 0.3 };            // atmospheres: well under the music (Dec 3: half of 0.6)
const AMBIENCE = { 
   garden_dark: 1.0, 
   garden_bright: 1.0, 
   forest: 1.0, 
   market: 1.0, 
   race: 1.0,
   studio: 1.0,
   menu: 1.0
};

const FX = { 
   race: 
   { 
      honk_0: 1, 
      honk_1: 1,
      honk_2: 1 
   } 
};

const LEVELS = { BUSES, AMBIENCE, FX };
const busLevel = b => (BUSES[b] != null ? BUSES[b] : 1);
const ambienceLevel = scene => (AMBIENCE[scene] != null ? AMBIENCE[scene] : 1);
const fxLevel = (scene, name) => (FX[scene] && FX[scene][name] != null ? FX[scene][name] : 1);

export { LEVELS, ambienceLevel, busLevel, fxLevel };
