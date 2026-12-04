/* Private preview: generator inventory keyed by the game's existing architectural profiles. */
(() => {
  'use strict';
  const architecture = window.WorldArchitecture;
  const native = Object.freeze({
    homes: 'renderHouseStages',
    businesses: 'drawShops',
    publicWorks: 'drawCivicBuilding'
  });
  const roman = Object.freeze({
    ...native,
    homes: 'MundoRomanHomes.buildStages',
    businesses: 'MundoRomanBusinesses.build'
  });
  // The released Rome entry inherits the Italian style while using its own compiled models.
  const entries = Object.values(architecture.profiles).map(profile => [profile.id, Object.freeze({
    id: profile.id, profile, generators: native
  })]);
  const families = Object.freeze({...Object.fromEntries(entries), rome: Object.freeze({
    id: 'rome', profile: architecture.profiles.rome || architecture.profiles.italy, generators: roman
  })});
  const resolved = new WeakMap();
  function forCity(city) {
    if (!city) return families[architecture.forCity(city).id];
    if (!resolved.has(city)) {
      const id = city.id === 'gn-3169070' && city.countryCode === 'IT' ? 'rome' : architecture.forCity(city).id;
      resolved.set(city, families[id]);
    }
    return resolved.get(city);
  }
  window.MundoArchitectureFamilies = Object.freeze({families, forCity});
})();
