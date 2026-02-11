// Store element definitions and their electron shell configurations.
export const ELEMENTS = [
  {
    key: 'hydrogen',
    name: 'Hydrogen',
    symbol: 'H',
    atomicNumber: 1,
    neutrons: 0,
    shells: [{ type: 's', n: 1, electrons: 1 }],
  },
  {
    key: 'helium',
    name: 'Helium',
    symbol: 'He',
    atomicNumber: 2,
    neutrons: 2,
    shells: [{ type: 's', n: 1, electrons: 2 }],
  },
  {
    key: 'lithium',
    name: 'Lithium',
    symbol: 'Li',
    atomicNumber: 3,
    neutrons: 4,
    shells: [
      { type: 's', n: 1, electrons: 2 },
      { type: 's', n: 2, electrons: 1 },
    ],
  },
  {
    key: 'carbon',
    name: 'Carbon',
    symbol: 'C',
    atomicNumber: 6,
    neutrons: 6,
    shells: [
      { type: 's', n: 1, electrons: 2 },
      { type: 's', n: 2, electrons: 2 },
      { type: 'p', n: 2, electrons: 2 },
    ],
  },
  {
    key: 'oxygen',
    name: 'Oxygen',
    symbol: 'O',
    atomicNumber: 8,
    neutrons: 8,
    shells: [
      { type: 's', n: 1, electrons: 2 },
      { type: 's', n: 2, electrons: 2 },
      { type: 'p', n: 2, electrons: 4 },
    ],
  },
]

// Expose menu-friendly options for the UI.
export const ELEMENT_OPTIONS = ELEMENTS.map((element) => ({
  key: element.key,
  label: `${element.name} (${element.symbol})`,
}))

// Look up an element by key, with a fallback to hydrogen.
export const getElementByKey = (key) =>
  ELEMENTS.find((element) => element.key === key) || ELEMENTS[0]
