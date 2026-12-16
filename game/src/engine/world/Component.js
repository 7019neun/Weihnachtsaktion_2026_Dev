/* (Dec 16) A piece of behaviour a game object (engine/world/GameObject.js) carries: smoke from a cigarette, breath in the cold,
   wandering about, a light it gives. Components keep the class tree shallow: a smoking character is a character with a Smoking
   component, not a SmokingCharacter class. All methods are optional:
     attach(owner) / detach(owner)   added to / taken from an object
     update(dt, owner)               each step, before the object's own logic
     draw(owner, x, y)               after the object is drawn; x, y: its feet on the screen */
class Component {
  attach(owner) {}
  detach(owner) {}
  update(dt, owner) {}
  draw(owner, x, y) {}
}

export { Component };
