// The desk needs the current transition flags, never the timer handles,
// media objects or mutable request that produced them.
export function createProjectionState(source){
 return Object.freeze({
  get live(){return source.live},
  get inHall(){return source.inHall},
  get scene(){return !source.live?'':source.inHall?'hall':'slides'},
  get activeAlarm(){return source.alarm},
  get countdown(){return source.countdown},
  get scheduled(){return source.scheduled},
  get pending(){return source.pending},
  get playing(){return source.playing},
  get capturing(){return !!source.take},
  get recording(){return !!source.take?.recorder},
  get activity(){return source.take?source.name(source.take.kind):''},
  get busy(){return !!(source.take||source.playing||source.alarm||source.countdown)},
  get locked(){return this.busy||source.pending}
 })
}
