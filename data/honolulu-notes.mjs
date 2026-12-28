// Hand-checked facts layered over OpenStreetMap for the demo area.
// Every price, hour or booking rule here names the page it came from and when.
const checked = '2026-12-28';
const src = (label, url) => ({ label, url, checked });
const DLNR = src('Hawaiʻi State Parks', 'https://dlnr.hawaii.gov/dsp/parks/oahu/diamond-head-state-monument/');
const RP = 'https://www.resortpass.com/s/us/hi/oahu/pool';
const pass = from => ({ dayPass: { from, currency: 'USD', src: src('ResortPass', RP) } });
const SURF = 'Check surf and lifeguard conditions before you swim.';

export const notes = {
  n4984188460: { name: 'Diamond Head Summit Trail', kind: 'trail', mins: 110, cost: 1, price: '$5 per person, $10 per car for non-residents', reserve: 'required', hours: '06:00-16:30; Dec 25 off; Jan 01 off', hoursNote: 'Last entry is 4:30 pm. The gates lock at 6 pm.', busy: .8,
    desc: 'A steep 0.8-mile climb inside an old volcanic crater, finishing on stairs, with all of Waikīkī laid out below.', sources: [DLNR], photos: ['diamondhead', 'crater'], t: { views: 1, adventure: .9, unique: .6, photo: .7 } },
  n1482687185: { name: 'Hanauma Bay', kind: 'beach', mins: 180, cost: 2, price: '$25 plus a booking fee for non-residents. Children 12 and under are free.', reserve: 'required', hours: 'We-Su 06:45-13:30; Dec 25 off; Jan 01 off', hoursNote: 'These are entry hours. The beach closes at 3 pm.', busy: .75,
    desc: 'A flooded volcanic crater with a protected reef, and one of the island’s best-known places to snorkel.', caution: SURF, sources: [src('City and County of Honolulu', 'https://www.honolulu.gov/dpr/hanauma-bay-nature-preserve/')], photos: ['hanauma'], t: { swim: 1, nature: .95, unique: .7, views: .8, relax: .6 } },
  w147229653: { hide: true }, w38547440: { hide: true }, n985084199: { hide: true },
  w158322483: { name: 'Makapuʻu Point Lighthouse Trail', kind: 'trail', mins: 100, cost: 0, price: 'No entrance fee', hours: '07:00-18:45', hoursNote: 'Winter hours. Summer hours run an hour later.', busy: .6,
    desc: 'A paved mile up to a clifftop lookout above a red-roofed lighthouse. Humpback whales pass offshore from November to May.', sources: [src('Hawaiʻi State Parks', 'https://dlnr.hawaii.gov/dsp/parks/oahu/kaiwi-state-scenic-shoreline/')], photos: ['lighthouse', 'makapuu'], t: { views: 1, nature: .8, adventure: .7, photo: .85, unique: .5 } },
  w218679862: { desc: 'The long, shallow curve of sand in front of the hotels, with Diamond Head at the far end.', caution: SURF, photos: ['waikiki', 'waikikidusk', 'palms'], sunset: true, busy: .9, t: { views: .85, photo: .65, towns: .4 } },
  w218679861: { desc: 'The stretch of beach beside Kapiʻolani Park, past the end of the hotel strip.', caution: SURF, photos: ['queens'], t: { views: .75 } },
  w117315648: { name: 'Kaimana Beach', desc: 'A small beach at the Diamond Head end of Waikīkī, next to the old Natatorium.', caution: SURF, busy: .4 },
  w179741972: { name: 'Magic Island Lagoon', desc: 'A walled lagoon at the tip of the Ala Moana peninsula, facing west into the sunset.', caution: SURF, photos: ['magicisland', 'magicsunset'], sunset: true, t: { views: .9, relax: .95, photo: .7 }, busy: .45 },
  w179741971: { desc: 'A long, reef-sheltered beach beside a big city park.', caution: SURF, photos: ['alamoana', 'alamoana2'], sunset: true, busy: .5, t: { views: .75 } },
  w218680183: { hide: true },
  r3524264: { name: 'Duke Kahanamoku Beach and Lagoon', desc: 'The wide western end of Waikīkī, with a saltwater lagoon beside the Hilton Hawaiian Village.', caution: SURF, busy: .65 },
  n2158584787: { name: 'Mānoa Falls Trail', kind: 'waterfall', mins: 110, desc: 'A rainforest walk through bamboo and vines to a tall, thin waterfall at the back of Mānoa Valley. Expect mud.', caution: 'Skip it in heavy rain. Streams here rise quickly.', photos: ['bamboo', 'manoafalls', 'vines'], t: { nature: 1, adventure: .8, photo: .8 }, busy: .55 },
  n5315544521: { desc: 'A roadside lookout high above the city, with Diamond Head and the whole of Waikīkī in one frame.', photos: ['tantalus'], notable: true, busy: .4, t: { views: 1, photo: 1, hidden: .4 } },
  n4560930392: { photos: [] },
  n1255218824: { name: 'Hālona Blowhole Lookout', desc: 'A coastal pull-off where waves push seawater up through a hole in the lava.', caution: 'Stay behind the barriers and away from the blowhole.', photos: ['blowhole'], notable: true, busy: .55 },
  n5039085624: { name: 'Hālona Beach Cove', kind: 'viewpoint', desc: 'A pocket of sand between lava cliffs, best enjoyed from the lookout above.', caution: 'Currents here are strong. Treat it as a view, not a swim.', photos: ['halona'], t: { views: .9, photo: 1, hidden: .5, unique: .5 } },
  n368391824: { hide: true },
  w67136074: { desc: 'The restored royal residence of the last Hawaiian monarchs, in the middle of downtown.', photos: ['iolani', 'banyan'], t: { culture: 1, photo: .85, unique: .7, towns: .5 } },
  w460136352: { name: 'Shangri La Museum', reserve: 'required', cost: 2, costFrom: 'estimate', desc: 'Doris Duke’s oceanfront house and Islamic art collection. Visits are by booked tour from a partner museum, not at the door.', hoursNote: 'Tour days vary. Tickets go on sale monthly.', sources: [src('Hawaiʻi Magazine', 'https://www.hawaiimagazine.com/new-updates-at-shangri-la/')], t: { unique: .9, photo: .8, views: .5 } },
  n2071060278: { desc: 'A rainforest botanical garden at the head of Mānoa Valley, run by the University of Hawaiʻi.' },
  r11875013: { desc: 'Cactus, plumeria and dryland plants growing inside a volcanic crater.' },
  r14866282: { desc: 'The big green park between Waikīkī and Diamond Head, shaded by old banyans.' },
  // Known hazards or closed areas. Never recommended.
  n4422877217: { hide: true }, n8668128745: { hide: true }, n6078133886: { hide: true }, n4658712692: { hide: true }, n5750422321: { hide: true }, r6593109: { hide: true }, w1569895222: { hide: true },
  n8713099817: { hide: true }, n4880893602: { hide: true }, n4607728236: { hide: true }, n4947798432: { hide: true }, n8509332217: { hide: true }, n12646937809: { hide: true }, w257154144: { hide: true }, w335700472: { hide: true }, n14005267366: { hide: true }, r3489666: { hide: true },
  n3481907175: { name: 'Koko Crater Stairs', kind: 'trail', mins: 90, desc: 'A relentless climb up an old railway line to a crater rim with views along the coast.', t: { adventure: 1, views: .95, nature: .5, relax: 0 }, busy: .55 },
  n4640801919: { kind: 'viewpoint', desc: 'A rock formation on the shoreline below Makapuʻu, named for the volcano goddess.' },
};
// Only maintained, well-used trails are suggested. Many other paths on the map are
// steep, eroded or closed, and the map alone can't tell you which.
export const trailOk = /waʻ?'?ahila|kalawahine|manoa cliff|moleka|ualaka|ohi'a|kuli'ou'ou ridge|pauoa flats|makiki valley|maunalaha|kanealole|kolowalu|judd|nahuina|hawai'iloa|wiliwilinui|kaiwi shoreline|makapuʻu|diamond head|koko crater/i;
// Matched by hotel name because one hotel can be mapped more than once.
export const hotelNotes = [
  [/^hilton hawaiian village/i, { ...pass(40) }], [/^prince waikiki/i, { ...pass(50) }], [/alohilani/i, { ...pass(40) }],
  [/outrigger reef/i, { ...pass(40) }], [/^waikiki beach marriott/i, { ...pass(40) }], [/outrigger waik[iī]k[iī] paradise/i, { ...pass(35) }],
  [/^hyatt regency waikiki/i, { ...pass(30) }], [/^embassy suites/i, { ...pass(25) }], [/^the laylow/i, { ...pass(25) }], [/^holiday inn express/i, { ...pass(25) }],
  [/^the ambassador/i, { ...pass(25) }], [/^hyatt centric/i, { ...pass(20) }], [/^hotel le croix/i, { ...pass(20) }], [/^pagoda hotel/i, { ...pass(20) }], [/^hyatt place/i, { ...pass(15) }], [/^the kahala hotel/i, { ...pass(115) }],
  [/^(the )?royal hawaiian hotel/i, { photos: ['royal'] }], [/^sheraton waikiki$/i, { photos: ['sheraton'] }], [/^moana surfrider/i, { photos: ['moana'] }],
];
const F = 'https://www.flickr.com/photos/', P = (id, who, file, lic, cap) => ({ who, page: F + id, lic, cap });
export const photos = {
  waikiki: P('34128007@N04/15511772790', 'Prayitno', 'wk5', 'CC BY 2.0', 'Waikīkī from the sea wall'),
  waikikidusk: P('34128007@N04/15374652645', 'Prayitno', 'wk3', 'CC BY 2.0', 'Waikīkī Beach in the evening'),
  palms: P('34128007@N04/15452930867', 'Prayitno', 'wk4', 'CC BY 2.0', 'Palms behind the beach'),
  skyline: P('34128007@N04/15187607658', 'Prayitno', 'wk2', 'CC BY 2.0', 'Waikīkī from offshore'),
  queens: P('34128007@N04/15462679910', 'Prayitno', 'waikikihyatt', 'CC BY 2.0', 'Looking down on the beach from a hotel'),
  diamondhead: P('34128007@N04/15544503191', 'Prayitno', 'diamondhead', 'CC BY 2.0', 'The view from the summit'),
  crater: P('34128007@N04/15361623910', 'Prayitno', 'crater', 'CC BY 2.0', 'The crater from the air'),
  hanauma: P('34128007@N04/15551370811', 'Prayitno', 'hanauma', 'CC BY 2.0', 'Hanauma Bay from above'),
  halona: P('34128007@N04/15381882358', 'Prayitno', 'halona', 'CC BY 2.0', 'Lava rock at Hālona'),
  sheraton: P('34128007@N04/15133175013', 'Prayitno', 'sheraton', 'CC BY 2.0', 'The Sheraton at night'),
  moana: P('34128007@N04/15752514095', 'Prayitno', 'moana', 'CC BY 2.0', 'The Moana’s entrance at night'),
  blowhole: P('22007612@N05/51871629137', 'Gage Skidmore', 'blowhole', 'CC BY-SA 2.0', 'The coast at the lookout'),
  manoafalls: P('40315625@N08/16427194066', 'Edmund Garman', 'manoafalls', 'CC BY 2.0', 'Mānoa Falls'),
  magicsunset: P('40315625@N08/16209418155', 'Edmund Garman', 'magicsunset', 'CC BY 2.0', 'Sunset from Magic Island'),
  magicisland: P('jdnx/4912718068', 'Daniel Ramirez', 'magic2', 'CC BY 2.0', 'Sunset from Magic Island'),
  alamoana: P('jdnx/6734874091', 'Daniel Ramirez', 'alamoana', 'CC BY 2.0', 'Sunset at Ala Moana'),
  alamoana2: P('jdnx/28866356764', 'Daniel Ramirez', 'am1', 'CC BY 2.0', 'Sunset at Ala Moana'),
  bamboo: P('jdnx/8330330105', 'Daniel Ramirez', 'trail', 'CC BY 2.0', 'Bamboo on the trail'),
  vines: P('jdnx/8330305707', 'Daniel Ramirez', 'trail2', 'CC BY 2.0', 'Forest on the trail'),
  makapuu: P('ericinhawaii/14494360192', 'Eric Tessmer', 'makapuu', 'CC BY 2.0', 'Surf below the point'),
  lighthouse: P('23155134@N06/6748327465', 'Pete Markham', 'mk3', 'CC BY-SA 2.0', 'The lighthouse from the trail'),
  tantalus: P('sapphotography/5689046503', 'InSapphoWeTrust', 'tantalus', 'CC BY-SA 2.0', 'The view from Tantalus'),
  royal: P('w_lemay/52272174492', 'Warren LeMay', 'royalB', 'CC BY-SA 2.0', 'The Royal Hawaiian'),
  iolani: P('w_lemay/52222121602', 'Warren LeMay', 'iolani', 'CC BY-SA 2.0', 'ʻIolani Palace'),
  banyan: P('w_lemay/52229190572', 'Warren LeMay', 'banyan', 'CC BY-SA 2.0', 'Banyan on the palace grounds'),
};
export const photoFiles = { waikiki:'wk5', waikikidusk:'wk3', palms:'wk4', skyline:'wk2', queens:'waikikihyatt', magicisland:'magic2', alamoana2:'am1', bamboo:'trail', vines:'trail2', lighthouse:'mk3', royal:'royalB' };
