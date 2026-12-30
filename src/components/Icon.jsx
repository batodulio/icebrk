const PATHS = {
  arrow: 'M4 12h15M13 6l6 6-6 6',
  shuffle: 'M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.8 0 3-1.3 4-3M13.500 9.500C14.500 8 15.700 7 17.500 7H21M18 4l3 3-3 3M18 14l3 3-3 3',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
}

/** One stroke, one weight, for every icon on the landing page. */
export default function Icon({ name, size = 20 }) {
  return (
    <svg className="lp-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
