/* (Dec 16) A prop that can move (the train, the car): the same drawing, with a speed. Its owner scene moves it (x, top, base)
   for now; a vehicle's own driving logic goes into update(dt). */
import { Prop } from './Prop.js';

class Vehicle extends Prop {
  update(dt) { super.update(dt); }
}

export { Vehicle };
