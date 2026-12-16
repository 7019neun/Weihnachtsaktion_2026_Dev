/* (Dec 16) "pure virtual" methods for JavaScript: a base class calls abstract(this, 'name') in a method every subclass has to
   implement. Forgetting it fails loudly on the first call, naming the class and the method, instead of silently doing nothing. */

/** @param {object} obj the instance whose class forgot the method  @param {string} method */
function abstract(obj, method) {
  const cls = obj.constructor.name, base = Object.getPrototypeOf(obj.constructor).name || 'its base class';
  throw new Error(`${cls}.${method}() is not implemented (every ${base} has to implement it)`);
}

export { abstract };
