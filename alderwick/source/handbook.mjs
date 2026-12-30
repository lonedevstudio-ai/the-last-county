// Generate the player handbook from the simulation catalogue.
import { writeFileSync } from 'node:fs'
import { resources, sectors, tech, wallNames, defences, describe, levels } from './economy.mjs'
import { branches, studies, installations, professions, thresholds, ranks, roman, slug } from './catalog.mjs'
import { nextCosts, benchCosts, result, field } from './rules.mjs'
const sections = []
const section = (id, title, lead, items = []) => sections.push({ id, title, lead, items })
const text = (bag) => describe(bag) || 'None'
const card = (title, sub, body, tag = '') => ({ title, sub, body, tag })
const techList = (a) => a.map((k) => studies[k].label).join(' + ') || 'None'
const rows = sectors.flatMap((f) => f.recipes.map((r) => ({ ...r, f })))
const rank = (n) => roman[n] + ' ' + ranks[n]
const buildingNotes = [
  'Process timber, supply wall kits and build beds and storage. This workshop also hosts the three structural studies.',
  'Supply fittings and plates for construction, then steel, reinforcement and advanced armour. Leave some metal for the power station.',
  'Injured workers travel here for isolation. Treatment beds, diagnostics, trained staff and supplies shorten recovery. A staffed clinic with medicine supports households.',
  'Keep a food reserve. Ship food to homes, clinics and barracks. Process rations for consumption and training.',
  'Build melee and ranged gear, maintain stocks of abstract ammunition and research longer patrol ranges. Local patrols and guards need deliveries.',
  'Make notes, circuits and data. This is the only site that can complete general research. Look up all 56 studies in the research section.',
  'Assign the trainee here first. Bunks add beds. Enrol for a profession, train on the yard or post a sentry.',
  'Expand bulk storage, sort scrap and move freight. Loading bay ranks add one cargo unit per additional rank.',
  'Deliver fuel. A generator supplies four kW per generator rank. A turbine adds four kW and removes fuel dependence. A battery stores up to 200 units per rack rank. Switchboards reach 26 + 14 metres per rank. The regional grid removes the distance restriction.',
  'Collect rain, purify it and send clean water to workers by route. Each clean tank rank adds 30 storage.',
  'Couriers collect an available vehicle here before visiting their source. Carts lose 3 condition per trip. Vans and trucks lose 6 and consume one local fuel. Service before condition reaches zero.',
  'Use radio recruitment to fill beds. Detect a distress signal before a two-person rescue. Recon shows nearby enemies. A powered relay shares intelligence and extends coordination across town.',
  'Open the settlement dashboard here. Issue timed orders affecting sites within 48 m or the entire settlement with a powered communications relay.',
]
section(
  'start',
  'Your first street',
  'Daylight runs from 06:00 to 20:00 in ten minutes at normal speed. Night runs until 06:00 in seven minutes. Each dawn raises the map limit by five zombies, up to 300.',
  [
    card(
      '01 / Secure a foothold',
      'Chapel 01 holds the starter supplies.',
      'Tap a roof, clear any indoor threats, scavenge, take over and build the timber barricade. Scavenged goods remain on site. Keep one survivor free to carry supplies.',
    ),
    card(
      '02 / Build a supply chain',
      'Choose a Construction Workshop first.',
      'Gather timber and stone, mill planks, claim a neighbour and ship materials. Add agriculture and water production before expanding. Crew & jobs also offers gathering at any claimed site.',
    ),
    card(
      '03 / Unlock technology',
      'Add a Forge, Research Laboratory and Power Station.',
      'Use the lab to make notes. Study Measured plans to raise buildings to II. Each workstation has its own research branch. For higher skill requirements, repeat an easier job or train at Barracks.',
    ),
    card(
      '04 / Find shortages',
      'Settlement → Logistics',
      'The totals screen counts goods on shelves. It excludes cargo and materials already reserved for jobs. A missing item generates a request. A request waits if no stock, free worker, storage space or route is available.',
    ),
    card(
      '05 / Keep your place',
      'Game menu → Save game',
      'The same five browser slots retain progress, including interrupted work and journeys. An older shared inventory moves once to the first claimed site, or the chapel if there are no claims. The page pauses when hidden or closed. Sleep runs the whole simulation at 30× until dawn.',
    ),
    card(
      '06 / Watch for danger',
      'Settlement → Survivors shows current activity and known bases.',
      'Each survivor remembers nearby bases they have seen or visited. A survivor who spots a zombie tries to go around it. If it closes in, the survivor runs towards a known refuge or breaks sight behind cover. Outdoor crews pause barricade work, repairs and defence installations. A red progress bar shows the work they will resume when safe. Couriers keep their loads unless killed.',
    ),
    card(
      'Quest controls',
      'B opens Settlement or goes back. Y opens VR adjustments.',
      'Point either hand at a building. The dot highlights the target. Hold it there for 0.6 seconds, touch the building or press the trigger to open its floating panel. Only a trigger press or touch activates panel controls. Options → VR building dwell turns automatic opening off. Lift your thumb off the stick and squeeze the grip near the map to move it. X recentres. A rings the bell. The watch displays time. Save the watch and both laser offsets on the alignment screen.',
    ),
  ],
)
section(
  'stores',
  'Resource directory',
  resources.length +
    ' resources. The first 15 retain their previous save keys. For each resource the list shows its production sources and the recipes that consume it. Construction, research, meals, healthcare and equipment also draw on these stores.',
  resources.map((k, i) => {
    const sources = [
      ...field.filter(([, out]) => out[k]).map(([l]) => 'Field · ' + l),
      ...rows.filter((r) => r.out[k]).map((r) => r.f.title + ' · ' + r.label),
    ]
    const uses = rows.filter((r) => r.cost[k]).map((r) => r.label)
    const study = Object.values(studies)
      .filter((r) => r.cost[k])
      .map((r) => r.label)
    const fit = installations[k]
    return card(
      slug(k),
      sources.join(' / '),
      [
        uses.length ? 'Used for ' + uses.join(', ') : '',
        study.length ? 'Studies include ' + study.join(', ') : '',
        fit ? 'Install ' + fit[0] : '',
      ]
        .filter(Boolean)
        .join('. ') || 'Finished supplies for local use.',
      i < 15 ? 'Original' : 'Expansion',
    )
  }),
)
section(
  'jobs',
  'Survivors and supplies',
  'The eleven professions are ' +
    professions.join(', ') +
    '. All active adults can learn a skill through level I work. The simulator chooses a qualified available worker, preferring local specialists. Dependants cannot be assigned.',
  [
    card(
      'Skills and training',
      'Ranks I to V require ' + thresholds.join(', ') + ' XP.',
      'Train a stationed survivor in Barracks with 2 food and 1 water. The training yard and Barracks must match the current skill tier up to IV. Training takes 10 seconds per tier before bonuses and teaches the next tier. Beyond tier I, study the matching training technology first.',
    ),
    card(
      'Food, water and health',
      'One food or ration and one clean water per group of up to three every minute of simulation.',
      'Groups draw from their own site or field cache. Hunger halves work rate. Thirst removes another 20%. A zombie hit carries a 65% infection risk before screening research. A survivor returning injured goes to quarantine. Without a clinic, a claimed building can provide slower isolation.',
    ),
    card(
      'Production and transport',
      'Up to 16 queued orders at a site. One production or construction team works there at a time.',
      'Choose a batch, repeat order or local stock target. Eligible Essential orders precede Normal and Low. Couriers carry three units plus experience, warehouse and vehicle bonuses. Protect supplies with Local stockpile → Set reserve. A loaded courier finishes before a route closes. If a runner dies the cargo stays at the death location for manual or automatic recovery.',
    ),
    card(
      'Stock and electricity',
      'Base storage is 100 units plus 60 per facility rank.',
      'Warehouses add 220 per building rank and 60 per rack rank. A crate adds 40 units. A site at III, IV or V needs 1, 2 or 3 kW respectively for advanced production. Powered gates and floodlights each add 1 kW. Power stations generate their own power.',
    ),
    ...field.map(([name, out]) =>
      card(
        name,
        'Claimed site · Supply runner I · 14s',
        'No inputs. Produces ' + text(out) + '.',
        'Fieldwork',
      ),
    ),
  ],
)
section(
  'upgrades',
  'Buildings and workstations',
  'A facility begins at I with each workstation at I. Every upgrade advances one rank. A workstation cannot exceed its building. Listed times are base simulation seconds at 1× before travel, hunger, equipment, skills and command bonuses.',
  ranks.slice(1).map((name, i) => {
    const n = i + 1
    return card(
      rank(n),
      i
        ? 'Building · ' +
            text(nextCosts[n]) +
            ' · ' +
            [0, 0, 14, 24, 40, 65][n] +
            's · Builder ' +
            roman[i] +
            ' · ' +
            studies['construction' + n].label
        : 'Convert a secured building with the materials in its facility entry. Builder I · 10s.',
      i
        ? 'Each workstation · ' +
            text(benchCosts[n]) +
            ' · ' +
            6 * n +
            's · facility profession ' +
            roman[i] +
            ' · study the facility’s workstation project for rank ' +
            roman[n] +
            '.'
        : 'Starting stations are included with conversion. Choose Workstations to view a cutaway of the building.',
    )
  }),
)
for (const f of sectors) {
  const progression = f.tiers.map((v, i) => roman[i + 1] + ' ' + v).join(' · ')
  const tech = f.tiers.slice(1).map((_, i) => roman[i + 2] + ' ' + studies[f.branch + (i + 2)].label)
  const items = [
    card('Facility plan', text(f.cost) + ' · 10s · Builder I', progression, 'Conversion'),
    card(
      'Workstations',
      f.stations.join(' · '),
      'Upgrade skill · ' +
        f.role +
        '. Projects · ' +
        tech.join(' / ') +
        '. Each station has independent ranks I–V.',
      'Equipment',
    ),
    ...f.recipes
      .slice()
      .sort((a, b) => a.rank - b.rank)
      .map((r) =>
        card(
          r.label,
          'Facility ' +
            roman[r.rank] +
            ' · ' +
            f.stations[r.station] +
            ' ' +
            roman[r.rank] +
            ' · ' +
            r.role +
            ' ' +
            roman[r.level] +
            ' · ' +
            r.sec +
            's',
          'Inputs · ' + text(r.cost) + '<br>Result · ' + result(r) + '<br>Research · ' + techList(r.tech),
          'Rank ' + roman[r.rank],
        ),
      ),
  ]
  section('facility-' + f.id, f.title, buildingNotes[f.id], items)
}
section(
  'forts',
  'Takeover and defence',
  'Each site progresses from unclaimed to claimed, secured, specialised, operational and upgraded. Secured neighbours within 14.5 m combine into a fortress during construction. Perimeters defend the connecting path. Once integrity reaches zero, bring a repair kit or 3 wood and 1 stone.',
  [
    card(
      'Clear the building',
      'Guard I · 4s plus 4s per indoor threat',
      'Scavenge once for local materials in 5s. Take over in 6s. Hideaway shelters a survivor until recalled.',
    ),
    ...defences.map(([name, cost, , sec], i) =>
      card(
        name,
        text(cost) + ' · ' + sec + 's · Builder ' + roman[Math.max(i, 1)],
        [150, 350, 700, 1250][i] +
          ' integrity · ' +
          (i ? 'Research ' + tech.walls[i - 1][0] : 'Add 4s to join existing walls') +
          '.',
        wallNames[i + 1],
      ),
    ),
    ...Object.entries(installations).map(([k, [label, r, hp]]) =>
      card(
        label,
        '1 ' + slug(k) + ' · ' + 6 * r + 's · Builder ' + roman[Math.max(1, r - 1)],
        'Adds ' +
          hp +
          ' integrity. ' +
          (r > 1 ? 'Requires ' + studies['fortification' + r].label + '.' : 'No research required.'),
        'Install',
      ),
    ),
    card(
      'Guard duty',
      'Guard I · until recalled',
      'Guards reduce wall damage. Towers, alarms, occupied guard posts and powered defences improve coverage. Deliver weapons and ammunition to let guards fire.',
    ),
  ],
)
for (const [key, labels] of Object.entries(branches)) {
  const items = Object.values(studies)
    .filter((r) => r.branch === key)
    .map((r) => {
      const unlocks = rows.filter((a) => a.tech.includes(r.key)).map((a) => a.label)
      for (const f of sectors) if (f.branch === key) unlocks.push(f.title + ' stations ' + roman[r.rank + 1])
      if (key === 'construction') unlocks.push('Building rank ' + roman[r.rank + 1])
      if (key === 'fortification')
        unlocks.push(
          ...Object.values(installations)
            .filter(([, n]) => n === r.rank + 1)
            .map((a) => a[0]),
        )
      if (key === 'training') unlocks.push('Barracks specialist development')
      if (key === 'infection' && r.rank === 1) unlocks.push('Lower infection risk')
      const next = Object.values(studies)
        .filter((a) => a.tech.includes(r.key))
        .map((a) => a.label)
      return card(
        r.label,
        'Lab ' +
          roman[r.rank] +
          ' · ' +
          sectors[5].stations[r.station] +
          ' ' +
          roman[r.rank] +
          ' · Researcher ' +
          roman[r.level] +
          ' · ' +
          r.sec +
          's',
        'Cost · ' +
          text(r.cost) +
          '<br>Prerequisites · ' +
          techList(r.tech) +
          '<br>Unlocks · ' +
          unlocks.join(', ') +
          (next.length ? '<br>Next studies · ' + next.join(', ') : ''),
        'Tier ' + roman[r.rank + 1],
      )
    })
  section('tech-' + key, labels[0], 'Research Laboratory · ' + items.length + ' projects', items)
}
section(
  'specialist',
  'Specialist research',
  'Complete each branch in order at the named workshop. The previous workshop study and the listed laboratory project are required.',
  Object.entries(tech).flatMap(([k, arr]) => {
    const f = sectors[k === 'arms' ? 4 : 0]
    return arr.map(([name, cost, time, benefit], i) =>
      card(
        name,
        f.title +
          ' ' +
          roman[i + 1] +
          ' · ' +
          f.stations[0] +
          ' ' +
          roman[i + 1] +
          ' · ' +
          f.role +
          ' ' +
          roman[i + 1] +
          ' · ' +
          time +
          's',
        'Cost · ' +
          text(cost) +
          '<br>Prerequisites · ' +
          (i ? arr[i - 1][0] + ' + ' : '') +
          studies[(k === 'arms' ? 'equipment' : 'fortification') + (i + 2)].label +
          '<br>' +
          benefit,
      ),
    )
  }),
)
section(
  'families',
  'Population and families',
  'Reproduction is voluntary, adult-only and simulated in the background. The clock measures every interval in game time. New residents and expected births share the same capacity as radio recruits.',
  [
    card(
      'Secure housing',
      'Build a residential wing with 6 wood and 2 cloth in 14s or use Barracks.',
      'Install up to three beds per secured site using one bed and 6s each. A nursery uses one bed, 2 cloth and 4 wood and takes a Nurse I 18s. A schoolroom uses 3 planks, 3 notes and a Researcher I for 20s.',
    ),
    card(
      'Health and happiness',
      'Households are evaluated every 6 game hours.',
      'Meet the housing threshold, maintain at least 40 integrity, keep 4 food and 4 water locally and assign a doctor or nurse to a secure Medical Facility with medicine. Each accepted pregnancy uses 2 local food, 2 water and 1 medicine at the clinic. Healthy, happy, unrelated adults independently choose whether to participate.',
    ),
    card(
      'Ageing',
      'Pregnancy lasts 24–48 game hours.',
      'At normal maturation a newborn becomes a child after 24h, a teenager after another 48h and an adult 48h later. The nursery uses food and water. School attendance improves the new adult’s starting profession XP.',
    ),
    card(
      'Population settings',
      'Options → Population growth',
      'Adjust new pregnancies, chance, maturation speed, total population, spare beds, minimum clinic bed rank and happiness. The maximum is 36 residents. Lowering a limit preserves existing people and pregnancies.',
    ),
  ],
)
section(
  'outbreak',
  'Outbreak settings',
  'Every dawn adds a percentage of the original statistic, without compounding. With default settings the multipliers on Days 1, 2, 11 and 21 are 1.00, 1.05, 1.50 and 2.00. Wounded zombies retain current health unless a new lower maximum forces a clamp.',
  [
    ...Object.entries(levels).map(([k, a]) =>
      card(
        k,
        a.people + ' survivors · ' + a.zombies + ' starting zombies',
        'Base speed ×' +
          a.speed +
          ' · attack damage ×' +
          a.damage +
          '. Night doubles attack damage after other modifiers.',
      ),
    ),
    card(
      'Daily evolution',
      'Options → Zombie Difficulty',
      'Speed, maximum health and damage each default to +5% daily and a +100% ceiling. Each stat has separate settings. The settlement Outbreak panel shows the current game day, modifiers and caps. The population cap continues to increase independently.',
    ),
  ],
)
const style = `*{box-sizing:border-box}html{scroll-padding-top:98px}body{margin:0;background:#0b191c;color:#e4f1ed;font:16px/1.56 system-ui,sans-serif}main,header,nav>div{width:min(1120px,94vw);margin:auto}header{padding:56px 10px 25px}h1,h2{font:normal clamp(30px,5vw,50px)/1.06 Georgia,serif;margin:.3em 0}h2{font-size:32px}p{color:#b6cdca;margin:8px 0 19px;max-width:80ch}b,a{color:#78f0d7}small{color:#ffc071;font-weight:700;letter-spacing:.055em}nav{position:sticky;top:0;background:#0c1b1ff7;padding:10px 0;border-block:1px solid #315355;z-index:2}nav>div{display:flex;gap:7px}input,select{background:#193034;color:inherit;border:1px solid #507071;border-radius:8px;min-width:0;padding:12px;font:inherit;flex:1}section{padding:25px 8px 12px}section>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(315px,100%),1fr));gap:12px}article{background:#12272b;padding:18px;border-radius:10px;border:1px solid #274345;overflow-wrap:anywhere;font-size:14px}h3{margin:3px 0 9px;font-size:18px;color:#8ff2dc}article p{font-size:14px;margin:0 0 10px}a{float:right}footer{text-align:center;padding:48px}#empty{margin:38px} @media print{nav,a{display:none}article{break-inside:avoid}*{color:#111!important;background:white!important}}`
const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Alderwick · Settlement handbook</title><style>${style}</style>
<header><a href="./">Play Alderwick</a><small>ALDERWICK &nbsp; / &nbsp; FIELD GUIDE</small><h1>Settlement handbook</h1>
<p>13 facilities · 41 workstations · 66 resources · 121 facility orders · 62 research projects</p></header>
<nav><div><input type="search" aria-label="Search the handbook" placeholder="Search items, jobs or research"><select aria-label="Go to chapter"><option value="">Chapters</option>${sections.map((x) => '<option value="' + x.id + '">' + x.title + '</option>').join('')}</select></div></nav>
<main><p id="empty" hidden>No matching entries. Try a resource or building name.</p>${sections.map((x) => '<section id="' + x.id + '"><h2>' + x.title + '</h2><p>' + x.lead + '</p><div>' + x.items.map((a) => '<article><small>' + a.tag + '</small><h3>' + a.title + '</h3><p>' + a.sub + '</p>' + a.body + '</article>').join('') + '</div></section>').join('')}</main><footer>ALDERWICK &nbsp; / &nbsp; THE LAST COUNTY</footer>
<script>
const input=document.querySelector('input'),select=document.querySelector('select')
function search(){
 let found=false
 const q=input.value.trim().toLowerCase()
 for(const s of document.querySelectorAll('section')){
  const all=s.querySelector('h2').textContent.toLowerCase().includes(q)
  let show=false
  for(const a of s.querySelectorAll('article')){
    a.hidden=!all&&!a.textContent.toLowerCase().includes(q)
    if(!a.hidden)show=true
  }
  s.hidden=!show
  found=found||show
 }
 document.querySelector('#empty').hidden=found
}
input.oninput=()=>{search();scrollTo(0,document.querySelector('header').offsetHeight)}
select.onchange=()=>{input.value='';search();if(select.value)document.getElementById(select.value).scrollIntoView();else scrollTo(0,0)}
</script></html>`
writeFileSync(process.argv[2] || '../handbook.html', page)
