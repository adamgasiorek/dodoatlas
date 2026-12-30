// Dodo Atlas — database SEED: species, group and IUCN status definitions.
// Ranges here are the original hand-drawn outlines; migrations/0003_inaturalist_ranges.sql replaced most of them.
//
// Source seed (reference) — live data lives in Cloudflare D1 (species/groups/
// statuses/ranges tables), and the app reads it via src/api/atlas.js.
// This file is NOT imported by the app; it exists to rebuild the database.
// Geo helpers are in src/map/geo.js, UI strings in src/i18n.js.

// ---- helper regions: [lon,lat] rings (need not be closed) ----
const SUBSAHARA = [[-16,14],[8,16],[24,16],[38,10],[42,-4],[38,-18],[30,-30],[20,-34],[14,-30],[10,-14],[8,4],[-6,6],[-14,10]];
const AFR_SAV   = [[16,12],[38,10],[42,-4],[36,-20],[28,-30],[20,-30],[18,-18],[18,-4],[16,12]];
const CONGO     = [[8,5],[24,5],[28,-2],[22,-8],[12,-6],[9,-1]];
const WAFR_EQ   = [[-13,10],[16,8],[20,2],[10,-2],[-2,2],[-12,6]];
const INDIA_SEA = [[68,8],[80,6],[98,10],[110,14],[105,24],[92,28],[78,30],[70,24],[68,14]];
const CHINA_C   = [[100,27],[110,26],[113,31],[106,34],[100,32]];
const HIMALAYA  = [[70,30],[84,28],[98,30],[100,38],[86,42],[72,40],[68,34]];
const AMAZON    = [[-77,5],[-58,3],[-48,-4],[-55,-16],[-70,-14],[-77,-4]];
const CENTAM    = [[-104,20],[-84,10],[-78,8],[-83,16],[-96,22]];
const SAMER     = [[-79,9],[-52,3],[-40,-20],[-63,-42],[-73,-38],[-78,-14],[-80,-2]];
const SAMER_E   = [[-62,-2],[-42,-6],[-42,-24],[-58,-24],[-63,-12]];
const ANDES     = [[-79,8],[-71,-2],[-67,-20],[-71,-40],[-74,-40],[-73,-20],[-78,-2],[-80,4]];
const NAMER     = [[-160,28],[-100,26],[-64,30],[-58,48],[-92,60],[-130,62],[-162,58]];
const NAMER_PL  = [[-114,30],[-96,28],[-90,40],[-100,52],[-114,50]];
const AUS_E     = [[141,-11],[153,-13],[154,-30],[148,-39],[141,-38],[140,-25]];
const AUS_INT   = [[118,-19],[142,-20],[144,-32],[126,-34],[116,-28]];
const NZ        = [[166,-40],[179,-37],[174,-42],[168,-47],[166,-44]];
const GALAP     = [[-92,1],[-89,1],[-89,-1.6],[-92,-1.6]];
const KOMODO    = [[118.7,-8.2],[120.3,-8.2],[120.3,-9.0],[118.7,-9.0]];
const MEXCITY   = [[-99.5,19.0],[-98.7,19.0],[-98.7,19.7],[-99.5,19.7]];
const CHINA_RIV = [[103,25],[115,26],[116,33],[104,33],[102,29]];
const CAMEROON  = [[8.5,2],[13,2],[13,6.5],[8.5,6.5]];
const COSTARICA = [[-85.7,9.9],[-84.4,9.9],[-84.4,10.8],[-85.7,10.8]];
const SWNAM     = [[-115,31],[-108,31],[-108,38],[-115,38]];
const NATL      = [[-80,26],[-14,32],[-6,55],[-45,58],[-80,44]];
const EUR_EEL   = [[-12,36],[20,36],[30,55],[10,66],[-14,58],[-30,44]];
const SALTIE    = [[78,20],[98,22],[130,8],[142,-12],[122,-16],[95,2],[80,10]];
const ARCTIC = [
  [[-140,66],[-64,66],[-64,80],[-140,80]],
  [[-58,66],[-16,66],[-16,84],[-58,84]],
  [[50,66],[170,66],[170,78],[50,78]]
];
const ARCTIC_TUNDRA = [
  [[-150,60],[-60,60],[-60,73],[-150,73]],
  [[10,62],[170,62],[170,75],[10,75]]
];
const HOLARCTIC = [
  [[-160,32],[-58,32],[-58,66],[-160,66]],
  [[-10,36],[140,36],[140,68],[-10,68]]
];
const BROWNBEAR = [
  [[-155,40],[-120,40],[-120,66],[-155,66]],
  [[8,40],[145,40],[150,66],[8,66]]
];
const ANTARCTICA = [
  [[-62,-64],[-46,-64],[-46,-74],[-62,-74]],
  [[10,-66],[40,-66],[40,-72],[10,-72]],
  [[60,-64],[95,-64],[95,-70],[60,-70]],
  [[150,-68],[175,-68],[175,-77],[150,-77]],
  [[-150,-72],[-120,-72],[-120,-78],[-150,-78]]
];
const SUBANTARCTIC = [
  [[-39,-53],[-34,-53],[-34,-55.5],[-39,-55.5]],
  [[67,-48],[73,-48],[73,-50.5],[67,-50.5]],
  [[157,-52.5],[161,-52.5],[161,-55],[157,-55]],
  [[-63,-53.5],[-58,-53.5],[-58,-56],[-63,-56]]
];
const OCEANS_BIG = [
  [[-40,50],[-10,55],[-20,10],[-50,20]],
  [[-160,45],[-130,45],[-120,10],[-165,15]],
  [[-30,-8],[10,-8],[10,-50],[-40,-45]],
  [[58,-8],[110,-8],[110,-45],[58,-40]],
  [[150,-18],[178,-18],[178,-55],[150,-50]]
];
const TROP_OCEAN = [
  [[-95,22],[-78,22],[-70,-8],[-95,-5]],
  [[-55,20],[-15,20],[-15,-15],[-45,-12]],
  [[38,22],[100,22],[110,-12],[40,-18]],
  [[110,20],[175,20],[175,-18],[120,-18]]
];
const TEMP_COASTS = [
  [[-128,32],[-116,32],[-118,48],[-130,46]],
  [[-78,28],[-64,30],[-66,44],[-80,42]],
  [[15,-30],[30,-30],[28,-38],[16,-36]],
  [[112,-30],[120,-30],[122,-38],[113,-36]],
  [[168,-38],[179,-38],[176,-47],[168,-46]]
];
const TEMP_OCEAN = [
  [[-60,30],[-10,35],[-15,55],[-55,52]],
  [[-150,30],[-125,35],[-130,52],[-158,48]],
  [[-40,-30],[10,-30],[5,-48],[-45,-45]],
  [[70,-30],[120,-30],[120,-48],[70,-45]]
];
const FLAMINGO = [
  [[-8,10],[20,8],[35,0],[40,-8],[30,-24],[18,-30],[10,-18],[6,0],[-6,6]],
  [[-6,36],[8,44],[20,40],[10,34]],
  [[48,20],[78,20],[78,8],[50,8]]
];
const PEREGRINE = [
  [[-160,30],[-60,30],[-60,64],[-160,64]],
  [[-12,36],[60,36],[60,66],[-12,66]],
  [[70,10],[135,10],[135,50],[70,50]],
  [[112,-12],[153,-12],[153,-38],[113,-36]],
  [[-80,-2],[-40,-4],[-58,-40],[-74,-38]]
];
const BORNEO = [
  [[109,4],[119,3],[118,-4],[110,-4],[109,1]],
  [[95,5],[106,-1],[102,-6],[95,1]]
];

const S = (id, group, iucn, pl, en, sci, descPl, descEn, polys) =>
  ({ id, group, iucn, pl, en, sci, descPl, descEn, polys });

export const species = [
  // ---- MAMMALS ----
  S('loxodonta','mammals','EN','Słoń afrykański','African bush elephant','Loxodonta africana','Największy ssak lądowy; sawanny i lasy Afryki.','Largest land mammal; African savannas and forests.',[SUBSAHARA]),
  S('lion','mammals','VU','Lew','Lion','Panthera leo','Drapieżnik sawann, żyje w stadach zwanych stadami.','Savanna predator living in social prides.',[AFR_SAV]),
  S('gorilla','mammals','CR','Goryl zachodni','Western gorilla','Gorilla gorilla','Największa małpa człekokształtna; lasy dorzecza Konga.','Largest great ape; Congo Basin rainforests.',[CONGO]),
  S('chimp','mammals','EN','Szympans','Chimpanzee','Pan troglodytes','Nasz najbliższy krewniak; lasy równikowej Afryki.','Our closest relative; equatorial African forests.',[WAFR_EQ]),
  S('giraffe','mammals','VU','Żyrafa','Giraffe','Giraffa camelopardalis','Najwyższe zwierzę lądowe; sawanny wschodniej i południowej Afryki.','Tallest land animal; East and Southern African savannas.',[AFR_SAV]),
  S('blackrhino','mammals','CR','Nosorożec czarny','Black rhinoceros','Diceros bicornis','Roślinożerca zagrożony kłusownictwem dla rogu.','Browser critically threatened by horn poaching.',[AFR_SAV]),
  S('tiger','mammals','EN','Tygrys bengalski','Bengal tiger','Panthera tigris','Największy z kotów; lasy Indii i Azji Południowej.','Largest cat; forests of India and South Asia.',[INDIA_SEA]),
  S('panda','mammals','VU','Panda wielka','Giant panda','Ailuropoda melanoleuca','Żywi się niemal wyłącznie bambusem; góry środkowych Chin.','Feeds almost only on bamboo; mountains of central China.',[CHINA_C]),
  S('snowleopard','mammals','VU','Pantera śnieżna','Snow leopard','Panthera uncia','Skryty kot wysokich gór Azji Środkowej.','Elusive cat of high Central Asian mountains.',[HIMALAYA]),
  S('polarbear','mammals','VU','Niedźwiedź polarny','Polar bear','Ursus maritimus','Poluje z lodu morskiego; zagrożony ocieplaniem Arktyki.','Hunts from sea ice; threatened by Arctic warming.',ARCTIC),
  S('brownbear','mammals','LC','Niedźwiedź brunatny','Brown bear','Ursus arctos','Wszystkożerny; lasy Ameryki Płn. i Eurazji.','Omnivore of North American and Eurasian forests.',BROWNBEAR),
  S('graywolf','mammals','LC','Wilk szary','Gray wolf','Canis lupus','Poluje w watahach na całej półkuli północnej.','Pack hunter across the Northern Hemisphere.',HOLARCTIC),
  S('jaguar','mammals','NT','Jaguar','Jaguar','Panthera onca','Największy kot Ameryki; puszcze i mokradła.','Largest cat of the Americas; forests and wetlands.',[AMAZON, CENTAM]),
  S('anteater','mammals','VU','Mrówkojad wielki','Giant anteater','Myrmecophaga tridactyla','Bezzębny, zjada mrówki i termity; sawanny i lasy Am. Płd.','Toothless ant and termite eater of South America.',[SAMER]),
  S('koala','mammals','VU','Koala','Koala','Phascolarctos cinereus','Torbacz jedzący liście eukaliptusa; wschodnia Australia.','Marsupial eucalyptus-eater of eastern Australia.',[AUS_E]),
  S('redkangaroo','mammals','LC','Kangur rudy','Red kangaroo','Osphranter rufus','Największy torbacz; suche wnętrze Australii.','Largest marsupial; arid Australian interior.',[AUS_INT]),
  S('orangutan','mammals','CR','Orangutan borneański','Bornean orangutan','Pongo pygmaeus','Nadrzewna małpa; lasy Borneo i Sumatry.','Tree-dwelling ape; forests of Borneo and Sumatra.',BORNEO),
  S('bluewhale','mammals','EN','Płetwal błękitny','Blue whale','Balaenoptera musculus','Największe zwierzę w historii Ziemi; oceany świata.','Largest animal ever to have lived; world oceans.',OCEANS_BIG),
  S('bison','mammals','NT','Żubr amerykański','American bison','Bison bison','Symbol prerii; niegdyś miliony sztuk.','Icon of the prairie; once numbered in millions.',[NAMER_PL]),
  S('reindeer','mammals','VU','Renifer','Reindeer / Caribou','Rangifer tarandus','Wędruje po tundrze; jedyny jeleń, u którego rogi noszą też samice.','Migrates across tundra; both sexes bear antlers.',ARCTIC_TUNDRA),
  // ---- BIRDS ----
  S('baldeagle','birds','LC','Bielik amerykański','Bald eagle','Haliaeetus leucocephalus','Symbol USA; łowi ryby przy wodach Ameryki Płn.','Symbol of the USA; fishes North American waters.',[NAMER]),
  S('condor','birds','VU','Kondor wielki','Andean condor','Vultur gryphus','Jeden z największych ptaków latających; Andy.','One of the largest flying birds; the Andes.',[ANDES]),
  S('emperorpenguin','birds','NT','Pingwin cesarski','Emperor penguin','Aptenodytes forsteri','Wysiaduje jaja w antarktycznej zimie.','Incubates eggs through the Antarctic winter.',ANTARCTICA),
  S('kingpenguin','birds','LC','Pingwin królewski','King penguin','Aptenodytes patagonicus','Gniazduje na wyspach subantarktycznych.','Breeds on sub-Antarctic islands.',SUBANTARCTIC),
  S('flamingo','birds','LC','Flaming różowy','Greater flamingo','Phoenicopterus roseus','Różowy od barwników skorupiaków; słone jeziora.','Pink from crustacean pigments; saline lakes.',FLAMINGO),
  S('macaw','birds','LC','Ara szkarłatna','Scarlet macaw','Ara macao','Barwna papuga lasów tropikalnych Ameryki.','Colourful parrot of American tropical forests.',[AMAZON, CENTAM]),
  S('snowyowl','birds','VU','Sowa śnieżna','Snowy owl','Bubo scandiacus','Poluje w dzień na arktycznej tundrze.','Hunts by day on the Arctic tundra.',ARCTIC_TUNDRA),
  S('peregrine','birds','LC','Sokół wędrowny','Peregrine falcon','Falco peregrinus','Najszybsze zwierzę; nurkuje ponad 300 km/h.','Fastest animal; dives at over 300 km/h.',PEREGRINE),
  S('ostrich','birds','LC','Struś','Common ostrich','Struthio camelus','Największy ptak; nielotny biegacz sawann.','Largest bird; flightless runner of the savanna.',[AFR_SAV]),
  S('toucan','birds','LC','Tukan wielki','Toco toucan','Ramphastos toco','Wielki kolorowy dziób; lasy i sawanny Am. Płd.','Huge colourful bill; South American forests and savanna.',[SAMER_E]),
  S('kiwi','birds','VU','Kiwi','Kiwi','Apteryx','Nielotny nocny ptak; endemit Nowej Zelandii.','Flightless nocturnal bird; endemic to New Zealand.',[NZ]),
  S('secretarybird','birds','EN','Sekretarz','Secretarybird','Sagittarius serpentarius','Ptak drapieżny polujący pieszo na węże.','Bird of prey that hunts snakes on foot.',[SUBSAHARA]),
  // ---- REPTILES ----
  S('saltiecroc','reptiles','LC','Krokodyl różańcowy','Saltwater crocodile','Crocodylus porosus','Największy współczesny gad; wybrzeża Indo-Pacyfiku.','Largest living reptile; Indo-Pacific coasts.',[SALTIE]),
  S('nilecroc','reptiles','LC','Krokodyl nilowy','Nile crocodile','Crocodylus niloticus','Potężny drapieżnik afrykańskich rzek i jezior.','Powerful predator of African rivers and lakes.',[SUBSAHARA]),
  S('komodo','reptiles','EN','Waran z Komodo','Komodo dragon','Varanus komodoensis','Największa jaszczurka; kilka wysp Indonezji.','Largest lizard; a few Indonesian islands.',[KOMODO]),
  S('galapagostortoise','reptiles','VU','Żółw słoniowy','Galápagos tortoise','Chelonoidis niger','Może żyć ponad 100 lat; endemit Galapagos.','Can live over 100 years; endemic to the Galápagos.',[GALAP]),
  S('greenturtle','reptiles','EN','Żółw zielony','Green sea turtle','Chelonia mydas','Wędruje tysiące km między żerowiskami a plażami.','Migrates thousands of km between feeding and nesting sites.',TROP_OCEAN),
  S('kingcobra','reptiles','VU','Kobra królewska','King cobra','Ophiophagus hannah','Najdłuższy jadowity wąż; lasy Azji Płd.','Longest venomous snake; South Asian forests.',[INDIA_SEA]),
  S('gila','reptiles','NT','Helodermat arizoński','Gila monster','Heloderma suspectum','Jadowita jaszczurka pustyń południowego zachodu USA.','Venomous lizard of the US southwestern deserts.',[SWNAM]),
  S('marineiguana','reptiles','VU','Legwan morski','Marine iguana','Amblyrhynchus cristatus','Jedyna jaszczurka żerująca w morzu; Galapagos.','Only sea-foraging lizard; the Galápagos.',[GALAP]),
  // ---- AMPHIBIANS ----
  S('dartfrog','amphibians','LC','Drzewołaz','Poison dart frog','Dendrobates','Jaskrawe barwy ostrzegają przed toksynami; Amazonia.','Bright colours warn of toxins; Amazonia.',[AMAZON]),
  S('axolotl','amphibians','CR','Aksolotl meksykański','Axolotl','Ambystoma mexicanum','Zachowuje larwalne skrzela; kanały wokół Meksyku.','Keeps larval gills for life; canals near Mexico City.',[MEXCITY]),
  S('giantsalamander','amphibians','CR','Salamandra olbrzymia chińska','Chinese giant salamander','Andrias davidianus','Największy płaz świata; górskie rzeki Chin.','World’s largest amphibian; mountain rivers of China.',[CHINA_RIV]),
  S('goliathfrog','amphibians','EN','Żaba goliat','Goliath frog','Conraua goliath','Największa żaba świata; rzeki Kamerunu.','World’s largest frog; rivers of Cameroon.',[CAMEROON]),
  S('goldentoad','amphibians','EX','Ropucha złocista','Golden toad','Incilius periglenes','Wymarła w latach 80.; lasy mgliste Kostaryki.','Extinct since the 1980s; cloud forests of Costa Rica.',[COSTARICA]),
  // ---- FISH ----
  S('greatwhite','fish','VU','Żarłacz biały','Great white shark','Carcharodon carcharias','Wielki drapieżnik umiarkowanych wód przybrzeżnych.','Large predator of temperate coastal waters.',TEMP_COASTS),
  S('whaleshark','fish','EN','Rekin wielorybi','Whale shark','Rhincodon typus','Największa ryba; filtruje plankton w ciepłych morzach.','Largest fish; filter-feeds plankton in warm seas.',TROP_OCEAN),
  S('bluefin','fish','NT','Tuńczyk błękitnopłetwy','Atlantic bluefin tuna','Thunnus thynnus','Szybki wędrowiec Atlantyku; cenny w połowach.','Fast Atlantic migrant; prized by fisheries.',[NATL]),
  S('sunfish','fish','VU','Samogłów','Ocean sunfish','Mola mola','Najcięższa ryba kostna; umiarkowane oceany.','Heaviest bony fish; temperate oceans.',TEMP_OCEAN),
  S('europeaneel','fish','CR','Węgorz europejski','European eel','Anguilla anguilla','Rozmnaża się w Morzu Sargassowym, rośnie w rzekach Europy.','Spawns in the Sargasso Sea, grows in European rivers.',EUR_EEL)
];

export const groups = [
  { id:'mammals',    pl:'Ssaki',   en:'Mammals' },
  { id:'birds',      pl:'Ptaki',   en:'Birds' },
  { id:'reptiles',   pl:'Gady',    en:'Reptiles' },
  { id:'amphibians', pl:'Płazy',   en:'Amphibians' },
  { id:'fish',       pl:'Ryby',    en:'Fish' }
];

export const statuses = [
  { code:'EX', pl:'Wymarły',              en:'Extinct',               order:0 },
  { code:'CR', pl:'Krytycznie zagrożony', en:'Critically Endangered', order:1 },
  { code:'EN', pl:'Zagrożony',            en:'Endangered',            order:2 },
  { code:'VU', pl:'Narażony',             en:'Vulnerable',            order:3 },
  { code:'NT', pl:'Bliski zagrożenia',    en:'Near Threatened',       order:4 },
  { code:'LC', pl:'Najmniejszej troski',  en:'Least Concern',         order:5 }
];
