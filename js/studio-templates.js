/* WebForge Studio, expanded template library.
   Generated sector and format templates appended to StudioData.TPL.
   Classic script, loaded after studio-content.js and before the studio starts. */
(function () {
  'use strict';
  var SD = window.StudioData;
  if (!SD || !SD.REG || !SD.TPL) return;
  var REG = SD.REG, TPL = SD.TPL, THEMES = SD.TPL_THEMES || (SD.TPL_THEMES = {});
  var MAX = 180, MIN = 150;

  function E(type, text, extra) {
    var props = {};
    if (text !== undefined && text !== null) props.text = String(text);
    if (extra) for (var k in extra) props[k] = extra[k];
    return [type, props];
  }
  function list(v) { return String(v || '').split('|').filter(Boolean); }
  function contactOf(b) {
    var p = String(b.contact || '').split('|');
    return { email: p[0] || '', phone: p[1] || '', address: p[2] || '' };
  }
  function cityOf(b) { var p = contactOf(b).address.split(','); return p.length ? p[p.length - 1].trim() : ''; }
  function ratingOf(b) {
    var rows = list(b.stats), found = '';
    rows.forEach(function (row) {
      var p = row.split(':');
      if (!found && p[1] && /rating|review/i.test(p[1])) found = p[0];
    });
    return found || '4.8';
  }
  function productsOf(b) { return list(b.products && b.products.length ? b.products : 'House blend, 12|Gift box, 28|Seasonal set, 45').map(function (x) { return x.split(','); }); }
  function menuOf(b) { return list(b.menu && b.menu.length ? b.menu : 'Soup of the day, 7|House plate, 14|Cake, 5').join('|'); }
  function eventOf(b) {
    var p = String(b.event || ('Open day|Next month, ' + cityOf(b))).split('|');
    return { title: p[0] || 'Open day', when: p[1] || 'Next month', where: p[2] || cityOf(b) };
  }
  function photo(b, tag) { return 'https://picsum.photos/seed/wf-' + b.key + '-' + tag + '/1200/900'; }
  function serviceList(b) { return list(b.services); }
  function quote(b, i) { return list(b.quotes)[i] || list(b.quotes)[0] || b.tagline; }
  function hoursOf(b, s) { return b.hours || s.hours || 'Monday to Friday, 09:00 to 17:30|Saturday, 10:00 to 14:00|Sunday, closed'; }
  function touch(b) { var c = contactOf(b); return 'Talk to ' + b.brand + '|We reply within one working day.|' + c.email + '|' + c.phone + '|' + c.address; }
  function jobsOf(b, s) { var j = s.jobs || ['Manager', 'Specialist', 'Assistant']; return j; }
  function careerText(b, s) {
    var j = jobsOf(b, s), city = cityOf(b);
    return 'Open roles|We hire slowly and keep teams small.|' + j[0] + '|Full time, ' + city + '|' + j[1] + '|Full time, ' + city + '|' + j[2] + '|Part time, ' + city;
  }
  function postsOf(b) {
    var sv = serviceList(b);
    return [(sv[0] || 'Our work') + ', explained', (sv[1] || sv[0] || 'Our service') + ' without the fuss', 'What we learned about ' + (sv[2] || sv[0] || 'our work').toLowerCase()];
  }

  var SECTORS = [
    {
      cat: 'Trades & Home Services', key: 'trades', accent: '#b45309', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 4, bg: '#fffdf8', tint: '#fbf3e7',
      clients: 'Buildwell|Stonegate|Toolworks|Mason & Co|Northline',
      faqs: [['How soon can you come out?', 'Same day for emergencies, usually within four hours.'], ['Do you charge for a quote?', 'No. Quotes are free and fixed before work starts.']],
      plans: 'Call out,65|Half day,180|Full day,340',
      jobs: ['Plumber', 'Gas engineer', 'Electrician'],
      formats: ['landing', 'brochure', 'services', 'pricing', 'booking', 'careers'],
      businesses: [
        { brand: 'Hearth & Hammer', accent: '#b45309', tagline: 'Repairs done properly, first time.', intro: 'Gas, water and electric work for older homes across Leeds. Fixed quotes, tidy work and a two year guarantee on every job.', services: 'Emergency plumbing|Bathroom fitting|Boiler servicing', quotes: 'They found the leak, fixed it and left the kitchen cleaner than they found it.|A clear quote on Monday, the job finished by Thursday.|The only trade we call now.', stats: '1,200:Homes served|18:Years on the tools|4.9:Average rating|2 yr:Workmanship guarantee', contact: 'hello@hearthandhammer.co.uk|0113 496 0182|14 Kirkstall Road, Leeds', team: 'Dan Mercer, Founder|Priya Shah, Plumbing lead|Owen Bell, Electrician' },
        { brand: 'Northline Roofing', accent: '#92400e', tagline: 'Slate, tile and flat roofs that outlast the weather.', intro: 'Roof repairs, replacements and storm work across Northumberland. A survey first, photographs of every problem and no pressure to replace what can be repaired.', services: 'Slate roof repair|Flat roof replacement|Storm damage response', quotes: 'They photographed the leak, explained it in plain English and fixed it the same week.|A new roof that finally matches the rest of the street.|Honest about what did not need replacing.', stats: '840:Roofs completed|22:Years trading|4.8:Average rating|10 yr:Installation guarantee', contact: 'team@northlineroofing.co.uk|01670 512 884|Unit 3, Alnwick Business Park', team: 'Tom Renwick, Director|Aisha Cole, Surveyor|Greg Fenn, Site lead' }
      ]
    },
    {
      cat: 'Health & Dental', key: 'health', accent: '#0f766e', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 12, bg: '#ffffff', tint: '#eefaf7',
      clients: 'Healthwise|CareFirst|Medisure|Wellspring|Nurture',
      faqs: [['How do I register?', 'Ring reception or use the contact form and we will book a first appointment.'], ['Do you treat children?', 'Yes, from six months upwards.']],
      plans: 'Check up,55|Treatment,90|Care plan,28',
      jobs: ['Dentist', 'Hygienist', 'Receptionist'],
      formats: ['landing', 'brochure', 'services', 'pricing', 'booking', 'careers'],
      businesses: [
        { brand: 'Riverside Dental', accent: '#0f766e', tagline: 'Dentistry without the dread.', intro: 'A calm practice in Richmond with same day emergency slots, transparent prices and a hygienist who explains rather than lectures.', services: 'Routine check ups|Emergency appointments|Invisible aligners', quotes: 'The first dentist I have not put off seeing.|They showed me the scan and talked me through every option.|My children ask when they can go back.', stats: '4,600:Patients cared for|12:Clinicians|4.9:Patient rating|Same day:Emergency slots', contact: 'reception@riversidedental.co.uk|020 7946 0221|8 Riverside Walk, Richmond', team: 'Dr Lena Okafor, Principal dentist|Dr Sam Whitaker, Orthodontics|Nina Patel, Hygienist' },
        { brand: 'Meadow Physio', accent: '#115e59', tagline: 'Physiotherapy that gets you moving again.', intro: 'Musculoskeletal physiotherapy, sports rehab and post operative care in a purpose built studio in Bristol. The first session includes a full movement assessment.', services: 'Back and neck pain|Sports rehabilitation|Post operative recovery', quotes: 'Eight weeks of shoulder pain gone in four sessions.|They gave me a plan I could actually follow at home.|Back to running without the fear of it returning.', stats: '3,100:Sessions each year|9:Physiotherapists|4.9:Average rating|48 hr:First appointment', contact: 'hello@meadowphysio.co.uk|0117 496 0188|42 Gloucester Road, Bristol', team: 'Hannah Price, Clinical lead|Marcus Adeyemi, Sports rehab|Sofia Grant, Women’s health' }
      ]
    },
    {
      cat: 'Fitness & Movement', key: 'fitness', accent: '#15803d', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 10, bg: '#ffffff', tint: '#f2f9f3',
      clients: 'Stride|Ironworks|Motion|Pace|Groundwork',
      faqs: [['I have never trained before.', 'Every session scales to you. Book a taster and we will show you the basics.'], ['Can I pause a membership?', 'Yes, for up to three months a year.']],
      plans: 'Taster,12|Monthly,68|Annual,680',
      jobs: ['Strength coach', 'Yoga teacher', 'Front of house'],
      formats: ['landing', 'brochure', 'pricing', 'booking', 'course', 'careers'],
      businesses: [
        { brand: 'Kestrel Strength', accent: '#15803d', tagline: 'Strength training for ordinary bodies.', intro: 'Small group strength coaching in Sheffield. Six people to a session, a programme written for you and no mirrors on the walls.', services: 'Small group strength|Personal coaching|Beginner barbell course', quotes: 'I deadlifted my bodyweight at 52 and nobody laughed once.|The coaching is patient and specific, never a shouty bootcamp.|The first gym I have kept going to for more than a month.', stats: '620:Members|6:Coaches|4.9:Member rating|6:People per session', contact: 'train@kestrelstrength.co.uk|0114 496 0177|The Foundry, Sidney Street, Sheffield', team: 'Ruth Callan, Head coach|Dev Malik, Strength coach|Erin Shaw, Beginners lead' },
        { brand: 'Tidewater Yoga', accent: '#166534', tagline: 'Slow practice, strong results.', intro: 'Vinyasa, restorative and pregnancy yoga on the Dorset coast. Small classes, props provided and a teacher who notices.', services: 'Vinyasa flow|Restorative yoga|Pregnancy yoga', quotes: 'The only hour of my week where I stop thinking about work.|My back pain eased within a month of twice weekly classes.|A room that feels like a deep breath.', stats: '14:Classes weekly|480:Members|4.9:Average rating|9:Years teaching', contact: 'hello@tidewateryoga.co.uk|01202 496 0199|7 The Quay, Poole', team: 'Soraya Bell, Founder|Joss Field, Vinyasa|Nell Harper, Restorative' }
      ]
    },
    {
      cat: 'Beauty & Wellness', key: 'beauty', accent: '#be185d', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 14, bg: '#fffafc', tint: '#fdf1f6',
      clients: 'Salon Supply|Botanica|Pure|Fold|Sable',
      faqs: [['Do you take walk ins?', 'We do when there is a gap, but booking is safer.'], ['What is your cancellation policy?', 'Twenty four hours notice, otherwise half the appointment is charged.']],
      plans: 'Consultation,25|Treatment,55|Course of three,150',
      jobs: ['Stylist', 'Colourist', 'Therapist'],
      formats: ['landing', 'brochure', 'pricing', 'booking', 'comingsoon', 'careers'],
      businesses: [
        { brand: 'Field & Fern', accent: '#be185d', tagline: 'Skin, hair and hands with no fuss.', intro: 'A small salon in Bath offering skin treatments, colour and bridal work. Every appointment starts with a proper consultation and a patch test.', services: 'Facials and skin|Hair colour|Bridal styling', quotes: 'My skin has never looked calmer.|They talked me out of a colour that would have wrecked my hair.|The bridal trial was the least stressful part of the wedding.', stats: '2,800:Clients a year|7:Specialists|4.9:Average rating|15:Years in Bath', contact: 'book@fieldandfern.co.uk|01225 496 041|6 Margaret’s Buildings, Bath', team: 'Elise Hart, Owner|Rosa Ncube, Colourist|Ffion Rees, Skin therapist' },
        { brand: 'Copper & Sage', accent: '#9d174d', tagline: 'A barber shop and a quiet room.', intro: 'Cuts, shaves and beard work in Newcastle, with a back room for longer grooming appointments. Walk in or book ahead.', services: 'Cuts and styling|Hot towel shave|Beard shaping', quotes: 'The first haircut in years that grew out well.|Sharp, quick and no small talk unless you want it.|They made the wedding party easy.', stats: '9,400:Cuts a year|6:Barbers|4.9:Average rating|7:Days open', contact: 'shop@copperandsage.co.uk|0191 496 0312|21 Grey Street, Newcastle', team: 'Cal Brennan, Master barber|Joe Okafor, Barber|Sam Reid, Grooming' }
      ]
    },
    {
      cat: 'Restaurants & Bars', key: 'restaurants', accent: '#9a3412', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 2, bg: '#fffdf9', tint: '#f8f1e6',
      clients: 'The Guide|Coast|Field|Table|Locals',
      faqs: [['Do you cater for allergies?', 'Yes. Tell us when booking and the kitchen will adjust or suggest alternatives.'], ['Can we book the whole room?', 'Yes, for up to twenty four guests.']],
      plans: 'Lunch,28|Dinner,52|Tasting menu,85',
      jobs: ['Chef de partie', 'Sommelier', 'Front of house'],
      hours: 'Tuesday to Saturday, 12:00 to 14:30 and 18:00 to 21:30|Sunday, 12:00 to 16:00|Monday, closed',
      formats: ['landing', 'brochure', 'menu', 'booking', 'event', 'comingsoon'],
      businesses: [
        { brand: 'The Salt House', accent: '#9a3412', tagline: 'A short menu, changed when the boats come in.', intro: 'A twenty four seat restaurant on the Northumberland coast cooking whatever the day boats bring. Two sittings, one menu, no substitutions.', services: 'Tasting menu|Wine pairing|Private dining', quotes: 'The best fish I have eaten in England, full stop.|A room that feels like a treat without being stiff.|We booked again before we left.', stats: '24:Seats|2:Sittings an evening|4.9:Guest rating|3:AA rosettes', contact: 'hello@thesalthouse.co.uk|01665 496 018|1 Quay Street, Alnmouth', team: 'Iona Kerr, Chef|Ben Ames, Sommelier|Cara Doyle, Restaurant lead', menu: 'Oysters, 6|Day boat fish, 24|Salt baked celeriac, 18|Treacle tart, 9', event: 'Midsummer supper|21 June, 19:00|The Salt House' },
        { brand: 'Tavola', accent: '#7c2d12', tagline: 'Pasta made this morning, sauce made slowly.', intro: 'A neighbourhood Italian in south Manchester with a daily pasta board, a short wine list and tables you can linger at.', services: 'Fresh pasta|Sunday lunch|Private events', quotes: 'The rigatoni is worth the trip across town.|They remembered our table and our wine from last time.|Feels like a local, even on a first visit.', stats: '48:Covers|7:Pasta shapes daily|4.8:Average rating|11:Years open', contact: 'ciao@tavolamanchester.co.uk|0161 496 0104|88 Beech Road, Manchester', team: 'Luca Ferri, Chef|Maria Conti, Front of house|Jon Bell, Pastry', menu: 'Cacio e pepe, 14|Rigatoni al forno, 16|Tiramisu, 8|House red, 6', event: 'Pasta workshop|Every second Sunday, 11:00|Tavola back room' }
      ]
    },
    {
      cat: 'Cafes & Bakeries', key: 'cafes', accent: '#7c4a1e', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 8, bg: '#fffcf7', tint: '#f7efe4',
      clients: 'Mill & Field|Valley Roast|Grain|Crumb|Hearth',
      faqs: [['Do you sell out?', 'Most days by noon. Bread is reserved for collection until eleven.'], ['Can I order a celebration cake?', 'Yes, with five days notice.']],
      plans: 'Coffee,3|Breakfast,9|Bakery box,18',
      jobs: ['Baker', 'Barista', 'Pastry chef'],
      hours: 'Monday to Friday, 07:30 to 16:00|Saturday, 08:00 to 17:00|Sunday, 09:00 to 15:00',
      formats: ['landing', 'brochure', 'menu', 'event', 'product', 'comingsoon'],
      businesses: [
        { brand: 'Mill Lane Bakehouse', accent: '#7c4a1e', tagline: 'Bread out of the oven by seven.', intro: 'A sourdough bakery and coffee bar in Hebden Bridge. Flour from a mill eight miles away, coffee roasted in the next valley.', services: 'Sourdough loaves|Pastries|Coffee and cake', quotes: 'The best crust in the valley, and I have tried them all.|I plan my Saturday around the cardamom buns.|A cafe where you can sit with a book and nobody hurries you.', stats: '180:Loaves a day|4:Ovens|4.9:Average rating|8:Years baking', contact: 'hello@milllanebakehouse.co.uk|01422 496 016|12 Mill Lane, Hebden Bridge', team: 'Nell Harper, Baker|Ibrahim Said, Pastry|Tess Oakley, Coffee', menu: 'Sourdough loaf, 5|Cardamom bun, 3.5|Flat white, 3.2|Seasonal tart, 4.5', products: 'Sourdough loaf, 5|Granola jar, 7|Coffee beans, 14', event: 'Saturday baking table|Every Saturday, 10:00|Mill Lane Bakehouse' },
        { brand: 'The Reading Room', accent: '#a16207', tagline: 'Coffee, cake and somewhere to sit.', intro: 'A cafe and second hand bookshop in a converted chapel in Ludlow. Big tables, quiet corners and a children’s shelf.', services: 'Coffee bar|Breakfast and lunch|Bookshop', quotes: 'I came for a coffee and stayed for three hours.|The rare place where a laptop and a toddler are equally welcome.|Good books, better cake.', stats: '60:Seats|2,000:Second hand books|4.8:Average rating|7:Days open', contact: 'hello@readingroomludlow.co.uk|01584 496 022|3 Chapel Court, Ludlow', team: 'Ada Price, Owner|Miles Grant, Chef|Ruth Lin, Books', menu: 'Filter coffee, 2.8|Cheese toastie, 7.5|Lemon polenta cake, 4|Soup of the day, 6.5', products: 'Reading Room mug, 12|Book bundle, 15|House blend, 11', event: 'Poetry in the chapel|12 May, 19:30|The Reading Room' }
      ]
    },
    {
      cat: 'Retail & Shops', key: 'retail', accent: '#1f2937', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 6, bg: '#ffffff', tint: '#f4f5f7',
      clients: 'Forge Tools|Fieldwear|Iron & Oak|Cloth Co|Sharp',
      faqs: [['Can you order something in?', 'Yes, most things arrive within a week.'], ['Do you repair what you sell?', 'We repair and sharpen anything bought here.']],
      plans: 'Basic,25|Standard,45|Premium,80',
      jobs: ['Shop assistant', 'Workshop technician', 'Buyer'],
      formats: ['landing', 'brochure', 'product', 'directory', 'blog', 'comingsoon'],
      businesses: [
        { brand: 'Field Supply', accent: '#1f2937', tagline: 'Workwear and tools that get repaired.', intro: 'A hardware and workwear shop in Frome selling brands we can service, with a workshop out back for repairs and sharpening.', services: 'Workwear|Hand tools|Repairs and sharpening', quotes: 'They fixed a ten year old coat rather than selling me a new one.|The only place nearby that stocks proper boots in my size.|Sharpened every chisel in the workshop for a tenner.', stats: '1,900:Products|42:Years trading|4.9:Average rating|Repairs:Every Saturday', contact: 'shop@fieldsupply.co.uk|01373 496 027|9 Catherine Hill, Frome', team: 'Peter Voss, Owner|Ali Rahman, Tools|Kate Doyle, Repairs', products: 'Waxed work jacket, 145|Steel toe boots, 120|Sharpening stone, 28|Canvas tool roll, 42' },
        { brand: 'Loom & Thread', accent: '#374151', tagline: 'Cloth, patterns and lessons.', intro: 'A fabric shop in Norwich for dressmakers, quilters and people who just like cloth. Every bolt comes with a note on where it was woven.', services: 'Dress fabric|Quilting cotton|Classes', quotes: 'The staff helped me choose a lining that made the whole coat work.|A shop that treats beginners seriously.|I have never left without learning something.', stats: '3,200:Bolts|18:Years open|4.9:Average rating|24:Classes a term', contact: 'hello@loomandthread.co.uk|01603 496 039|14 St Benedicts Street, Norwich', team: 'Martha Reed, Owner|Suki Patel, Dressmaking|Eve Turner, Quilting', products: 'Linen metre, 18|Quilting bundle, 32|Pattern, 14|Beginner course, 85' }
      ]
    },
    {
      cat: 'Legal Services', key: 'legal', accent: '#1e3a5f', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 2, bg: '#ffffff', tint: '#f1f5fa',
      clients: 'Chambers|Brief|Counsel|Avery|Marchmont',
      faqs: [['How do fees work?', 'Fixed fees for standard work, hourly for anything open ended, agreed first.'], ['Do you offer a free first call?', 'Yes, twenty minutes to see whether we are the right fit.']],
      plans: 'First call,0|Fixed matter,650|Retainer,180',
      jobs: ['Solicitor', 'Paralegal', 'Legal secretary'],
      formats: ['landing', 'brochure', 'services', 'pricing', 'blog', 'careers'],
      businesses: [
        { brand: 'Ashcombe Law', accent: '#1e3a5f', tagline: 'Clear advice, plainly written.', intro: 'A five partner firm in Exeter handling property, family and employment work. Fixed fees for the common cases and a first call at no cost.', services: 'Property conveyancing|Family law|Employment advice', quotes: 'They explained a complicated lease in a way I could use.|A fixed quote that did not move.|Answered every email within a day.', stats: '5:Partners|31:Years established|4.8:Client rating|24 hr:Reply promise', contact: 'hello@ashcombelaw.co.uk|01392 496 051|2 Southernhay West, Exeter', team: 'Helen Ashcombe, Senior partner|Daniel Osei, Property|Rachel Pine, Employment' },
        { brand: 'Marchmont Legal', accent: '#172554', tagline: 'For people building a business.', intro: 'Commercial law for founders and small companies in Edinburgh. Contracts, share structures, disputes and the things nobody reads until they matter.', services: 'Company formation|Commercial contracts|Disputes', quotes: 'They caught a clause that would have cost us the company.|Straight answers, no billable fog.|Our contracts are finally in one place.', stats: '340:Clients|16:Years advising|4.9:Client rating|Fixed:Project fees', contact: 'mail@marchmontlegal.co.uk|0131 496 062|18 Rutland Square, Edinburgh', team: 'Ewan Marchmont, Partner|Zara Iqbal, Corporate|Calum Reid, Disputes' }
      ]
    },
    {
      cat: 'Accounting & Finance', key: 'accounting', accent: '#0f4c81', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 6, bg: '#ffffff', tint: '#f1f5fa',
      clients: 'Ledger|Tally|Books|Year End|Beacon',
      faqs: [['Do I need to switch software?', 'No. We work with what you already use and export clean records.'], ['How often should we talk?', 'Monthly for bookkeeping clients, quarterly for the rest.']],
      plans: 'Monthly,90|Quarterly,240|Annual,680',
      jobs: ['Accountant', 'Bookkeeper', 'Tax adviser'],
      formats: ['landing', 'brochure', 'services', 'pricing', 'blog', 'help'],
      businesses: [
        { brand: 'Ledger & Larch', accent: '#0f4c81', tagline: 'Numbers that make sense of the year.', intro: 'Accounting and tax for small businesses and freelancers in Cardiff. Monthly bookkeeping, plain English accounts and a partner who replies.', services: 'Year end accounts|Tax returns|Bookkeeping', quotes: 'I finally understand my own profit and loss.|They saved me more in one meeting than the annual fee.|Tax return season without the panic.', stats: '460:Clients|14:Years advising|4.9:Client rating|Fixed:Monthly fees', contact: 'hello@ledgerandlarch.co.uk|029 496 073|6 Cathedral Road, Cardiff', team: 'Owen Larch, Partner|Mei Chen, Tax|Gareth Price, Bookkeeping' },
        { brand: 'Beacon Financial', accent: '#0c4a6e', tagline: 'A steady hand on long term money.', intro: 'Independent financial planning in Guildford for people within ten years of retirement. Pensions, drawdown and inheritance, explained without jargon.', services: 'Retirement planning|Pensions and drawdown|Inheritance tax', quotes: 'They gave us a plan we could actually follow.|No product pushing, just a clear picture.|I understand where our money is for the first time.', stats: '280:Households|19:Years advising|4.9:Client rating|No:Commission', contact: 'hello@beaconfinancial.co.uk|01483 496 084|12 High Street, Guildford', team: 'Ruth Beacon, Adviser|Sam Ojo, Pensions|Lily Hart, Client care' }
      ]
    },
    {
      cat: 'Property', key: 'property', accent: '#334155', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 6, bg: '#ffffff', tint: '#f1f5f9',
      clients: 'Homeseek|Keyline|Doorstep|Market|Harbour',
      faqs: [['What is your fee?', '1.2 percent plus VAT for sales, 8 percent for lettings.'], ['How long does a sale take?', 'Eleven days average to offer, ten weeks to completion.']],
      plans: 'Valuation,0|Sales fee,1.2%|Lettings,8%',
      jobs: ['Sales negotiator', 'Lettings manager', 'Administrator'],
      formats: ['landing', 'brochure', 'services', 'directory', 'blog', 'careers'],
      businesses: [
        { brand: 'Wyndham & Co', accent: '#334155', tagline: 'Property advice from people who live here.', intro: 'An independent estate agency in Harrogate covering sales, lettings and probate valuations. Photographs taken by the person who writes the listing.', services: 'Sales|Lettings|Valuations', quotes: 'They sold ours in eleven days at asking price.|The only agent who did not inflate the valuation to win the instruction.|Straight about what needed fixing first.', stats: '1,100:Homes sold|26:Years local|4.8:Vendor rating|11 days:Average sale', contact: 'hello@wyndhamco.co.uk|01423 496 095|24 Parliament Street, Harrogate', team: 'James Wyndham, Director|Nina Shah, Sales|Tom Bell, Lettings' },
        { brand: 'Harbour Lettings', accent: '#475569', tagline: 'Renting without the runaround.', intro: 'A lettings agency on the Dorset coast managing flats and houses for owners who care how they are kept, and tenants who stay.', services: 'Fully managed lettings|Tenant finding|Maintenance', quotes: 'The first agency that fixed the boiler the same day.|Clear fees, no surprises at renewal.|Our flat has been let continuously for six years.', stats: '620:Properties managed|94%:Tenant retention|4.9:Owner rating|24 hr:Maintenance reply', contact: 'team@harbourlettings.co.uk|01202 496 106|5 Poole Quay, Poole', team: 'Ellie Harbour, Director|Ben Cole, Maintenance|Maya Rao, Tenancies' }
      ]
    },
    {
      cat: 'Architecture Studios', key: 'architecture', accent: '#27272a', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 0, bg: '#fbfaf7', tint: '#f1efe9',
      clients: 'The Practice|Building|Site|Detail|Form',
      faqs: [['Do you take on small projects?', 'Yes. A good extension is as interesting as a house.'], ['Can you handle planning?', 'We do, and we tell you honestly when it is unlikely.']],
      plans: 'Consultation,0|Concept,1800|Full service,6%',
      jobs: ['Architect', 'Part 2 assistant', 'Technologist'],
      formats: ['landing', 'portfolio', 'services', 'blog', 'brochure', 'careers'],
      businesses: [
        { brand: 'Stone & Sky', accent: '#27272a', tagline: 'Buildings that belong where they stand.', intro: 'An architecture practice in the Peak District working on houses, barns and small public buildings. RIBA chartered, planning led and quietly detailed.', services: 'Residential architecture|Barn conversions|Community buildings', quotes: 'They read the site better than we did.|A house that feels old and new at the same time.|Planning was the hard part and they carried it.', stats: '64:Projects built|2:RIBA awards|4.9:Client rating|18:Years practising', contact: 'studio@stoneandsky.co.uk|01629 496 117|The Old Joiners, Bakewell', team: 'Ella Stone, Director|Rafi Noor, Architect|Hana Pike, Interiors' },
        { brand: 'Formworks', accent: '#3f3f46', tagline: 'Small buildings, carefully made.', intro: 'A five person practice in Glasgow working on extensions, studios and infill housing. We draw by hand before we model.', services: 'Extensions|Studios and workspaces|Infill housing', quotes: 'The extension changed how we use the whole house.|They solved a difficult garden with one move.|A practice that listens before it draws.', stats: '38:Projects|5:Architects|4.8:Client rating|3:Years average build', contact: 'hello@formworks.co.uk|0141 496 128|19 Bell Street, Glasgow', team: 'Iris Lamont, Director|Cameron Reid, Architect|Sana Ali, Technologist' }
      ]
    },
    {
      cat: 'Interior Design', key: 'interiors', accent: '#8a5a44', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 4, bg: '#fffdf9', tint: '#f8f0e9',
      clients: 'Room|Linen|Fold|Craft|House',
      faqs: [['Can you work with our furniture?', 'Yes. Most schemes reuse at least half of what is already there.'], ['Do you project manage?', 'We can, or we can work alongside your builder.']],
      plans: 'Consultation,120|Room scheme,850|Full home,4%',
      jobs: ['Interior designer', 'Project coordinator', 'Sourcing assistant'],
      formats: ['landing', 'portfolio', 'services', 'pricing', 'blog', 'brochure'],
      businesses: [
        { brand: 'House of Linen', accent: '#8a5a44', tagline: 'Rooms that feel older than the trend.', intro: 'Interior design for homes in the Cotswolds, working with natural materials, local makers and whatever furniture you already love.', services: 'Full home design|Single room schemes|Styling and sourcing', quotes: 'She kept the things we loved and made them work.|A scheme that still looks right four years later.|The house finally feels like ours.', stats: '140:Homes designed|22:Years practising|4.9:Client rating|6:Local makers', contact: 'hello@houseoflinen.co.uk|01451 496 139|4 Digbeth Street, Stow-on-the-Wold', team: 'Clara Linen, Founder|Bea Moss, Designer|Joss Field, Sourcing' },
        { brand: 'North Room Studio', accent: '#6b4332', tagline: 'Practical interiors for real houses.', intro: 'An interior studio in Yorkshire for families who need storage, durability and a room that survives a Sunday. Trade discounts passed on.', services: 'Family homes|Storage design|Renovation interiors', quotes: 'The storage alone changed our mornings.|Beautiful and genuinely wipeable.|They worked around our budget without making it obvious.', stats: '210:Rooms completed|12:Years advising|4.8:Client rating|Trade:Discounts passed on', contact: 'studio@northroom.co.uk|0113 496 150|8 Otley Road, Leeds', team: 'Fran North, Director|Kit Adeyemi, Interiors|Lou Bell, Projects' }
      ]
    },
    {
      cat: 'Web & Tech Studios', key: 'webstudios', accent: '#4f46e5', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 12, bg: '#ffffff', tint: '#f3f2ff',
      clients: 'Aster|Foundry|Field|Signal|Form',
      faqs: [['How long does a site take?', 'Two weeks for a landing page, six to ten for a full site.'], ['Do we own the files?', 'Yes. Everything is handed over, including the source.']],
      plans: 'Landing,1800|Site,4800|Retainer,450',
      jobs: ['Designer', 'Developer', 'Producer'],
      formats: ['landing', 'portfolio', 'services', 'pricing', 'blog', 'careers'],
      businesses: [
        { brand: 'Aster Studio', accent: '#4f46e5', tagline: 'Websites with room to be exact.', intro: 'A design and build studio in London making marketing sites, design systems and small web apps for teams who care about the details.', services: 'Website design|Design systems|Web applications', quotes: 'They shipped a site that felt like us in a week.|The handover was clean enough to hand to our developer without a conversation.|Every detail considered, none of it fussy.', stats: '86:Projects|11:Years building|4.9:Client rating|2:Weeks average launch', contact: 'hello@aster.studio|+44 20 7946 0134|London, United Kingdom', team: 'Mara Ellis, Founder|Jonah Reed, Engineering|Iris Chan, Design' },
        { brand: 'Foundry Line', accent: '#4338ca', tagline: 'The quiet half of the internet.', intro: 'A small web studio in Bristol building accessible sites for charities, museums and public bodies. No tracking, no bloat and no dark patterns.', services: 'Accessible websites|Content design|Support and training', quotes: 'The first site we have had that passes every audit.|They trained our team instead of creating a dependency.|Beautiful, fast and honest.', stats: '120:Sites launched|9:Years building|4.9:Client rating|AA:Accessibility standard', contact: 'hello@foundryline.co.uk|0117 496 161|12 Mivart Street, Bristol', team: 'Theo Marsh, Director|Priya Nair, Front end|Sam Okoro, Content' }
      ]
    },
    {
      cat: 'Software Products', key: 'software', accent: '#2563eb', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 10, bg: '#ffffff', tint: '#eff4ff',
      clients: 'Northwind|Lumen|Orbit|Vector|Helio',
      faqs: [['Is there a free plan?', 'Yes, and it does not expire.'], ['Can I export my data?', 'Always, as CSV or JSON.']],
      plans: 'Free,0|Pro,12|Team,29',
      jobs: ['Engineer', 'Support lead', 'Product designer'],
      formats: ['landing', 'pricing', 'help', 'blog', 'comingsoon', 'careers'],
      businesses: [
        { brand: 'Tally', accent: '#2563eb', tagline: 'Invoices, quietly handled.', intro: 'Invoicing and expenses for freelancers who would rather be working. Send, chase and reconcile from one screen, with a plain CSV export.', services: 'Invoicing|Expense tracking|Tax summaries', quotes: 'I send an invoice in thirty seconds and forget about it.|The chase emails alone are worth the fee.|It does the one job and does it well.', stats: '18,400:Users|99.98%:Uptime|4.8:Rating|2 min:Setup', contact: 'hello@tally.app|0800 496 172|Remote, United Kingdom', team: 'Ada Wong, Founder|Miles Grant, Engineering|Ruth Lin, Support' },
        { brand: 'Signal Path', accent: '#1d4ed8', tagline: 'Status pages that tell the truth.', intro: 'Uptime monitoring and incident communication for small engineering teams. Checks every thirty seconds, public status pages and honest post mortems.', services: 'Uptime monitoring|Status pages|Incident reports', quotes: 'We found a failing checkout before a customer did.|Our status page has become a trust signal.|Set up in an afternoon, forgotten since.', stats: '2,100:Teams|30 sec:Check interval|99.99%:Uptime|4.9:Rating', contact: 'team@signalpath.io|020 7946 0183|40 Bank Street, London', team: 'Owen Bell, Founder|Sofia Grant, Engineering|Dev Malik, Reliability' }
      ]
    },
    {
      cat: 'Marketing Agencies', key: 'marketing', accent: '#c026d3', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 14, bg: '#ffffff', tint: '#fbf0fd',
      clients: 'Bright|Field|Common|Signal|North',
      faqs: [['Do you work with small budgets?', 'Yes. We scope to the budget instead of pretending it is bigger.'], ['Who owns the work?', 'You do, on final payment.']],
      plans: 'Audit,0|Sprint,2400|Retainer,1800',
      jobs: ['Strategist', 'Paid media lead', 'Content writer'],
      formats: ['landing', 'portfolio', 'pricing', 'blog', 'services', 'careers'],
      businesses: [
        { brand: 'Bright Field', accent: '#c026d3', tagline: 'Marketing that can be measured.', intro: 'A performance and content agency in Manchester for founder led businesses. We write, test and report in the same spreadsheet you can see.', services: 'Paid search|Content strategy|Analytics', quotes: 'They cut our ad spend and doubled the leads.|The monthly report is one page and I read it.|Finally an agency that says when something did not work.', stats: '64:Clients|3.4x:Average return|4.9:Client rating|1 page:Monthly report', contact: 'hello@brightfield.co.uk|0161 496 194|12 Lever Street, Manchester', team: 'Nadia Bright, Founder|Cal Dawson, Paid media|Mei Chen, Content' },
        { brand: 'Common Room', accent: '#a21caf', tagline: 'Brand and campaigns for places people live.', intro: 'A brand studio in Sheffield working with hospitality, property and civic clients. Strategy, identity and the launch campaign that follows.', services: 'Brand strategy|Identity design|Campaigns', quotes: 'They found the story we had been failing to tell.|Our new identity works on a matchbox and a building site.|Good people to have in the room.', stats: '92:Brands|14:Awards|4.8:Client rating|6:Weeks average identity', contact: 'studio@commonroom.co.uk|0114 496 205|33 Arundel Street, Sheffield', team: 'Jo Bailey, Partner|Rafi Noor, Design|Tess Oakley, Strategy' }
      ]
    },
    {
      cat: 'Education & Tutoring', key: 'education', accent: '#1d4ed8', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 8, bg: '#ffffff', tint: '#eef3ff',
      clients: 'Kepler|Writing Room|Scholars|Tutor|Study',
      faqs: [['Do you teach online?', 'Yes, and in person in Cambridge and Bath.'], ['What if we need to stop?', 'Lessons are booked in blocks and stop when you are ready.']],
      plans: 'Trial,0|Block of six,270|Term,720',
      jobs: ['Tutor', 'Course lead', 'Administrator'],
      formats: ['landing', 'course', 'pricing', 'blog', 'services', 'help'],
      businesses: [
        { brand: 'Kepler Tutors', accent: '#1d4ed8', tagline: 'Tutoring that builds independence.', intro: 'One to one maths and science tutoring in Cambridge, online or in person. Every plan starts with a diagnostic and ends when the student no longer needs us.', services: 'GCSE maths|A level physics|University entrance', quotes: 'My son went from a five to an eight in a year.|They taught him how to study, not just the syllabus.|Worth every hour.', stats: '1,400:Students|94%:Grade improvement|4.9:Parent rating|1:Diagnostic first', contact: 'hello@keplertutors.co.uk|01223 496 216|7 Mill Road, Cambridge', team: 'Dr Ruth Kepler, Founder|Sam Whitaker, Physics|Nina Patel, Maths' },
        { brand: 'The Writing Room', accent: '#1e40af', tagline: 'Clear writing, taught properly.', intro: 'Small group and one to one writing courses for adults and sixth formers, run from a studio in Bath and online. We edit in the room.', services: 'Essay writing|Creative writing|Business writing', quotes: 'I finally finished the thing I had been avoiding.|Feedback that was direct and kind.|The six weeks changed how I write at work.', stats: '780:Students|12:Years teaching|4.9:Student rating|6:Weeks a course', contact: 'hello@writingroombath.co.uk|01225 496 227|9 Trim Street, Bath', team: 'Ella Stone, Tutor|Ben Ames, Fiction|Maya Rao, Business writing' }
      ]
    },
    {
      cat: 'Childcare & Nurseries', key: 'childcare', accent: '#ea580c', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 16, bg: '#fffdf9', tint: '#fff3e9',
      clients: 'Acorns|Bramble|Little|Nurture|Grow',
      faqs: [['What ages do you take?', 'From six months to school age, plus holiday camps.'], ['Can we visit first?', 'Yes, any morning, by appointment.']],
      plans: 'Half day,32|Full day,58|Week,240',
      jobs: ['Early years practitioner', 'Room leader', 'Deputy manager'],
      formats: ['landing', 'brochure', 'services', 'pricing', 'booking', 'careers'],
      businesses: [
        { brand: 'Little Acorns', accent: '#ea580c', tagline: 'A nursery that feels like a second home.', intro: 'A 48 place nursery in St Albans with three rooms, a real garden and staff who stay. Open 7:30 to 18:00, term time and holidays.', services: 'Under twos|Toddler room|Pre school', quotes: 'My daughter runs in without looking back.|The staff remember what she did at the weekend.|The garden sold it to us and the care kept us.', stats: '48:Places|6:Years average staff stay|4.9:Parent rating|7:30:Opens', contact: 'hello@littleacorns.co.uk|01727 496 238|14 Hatfield Road, St Albans', team: 'Ruth Callan, Manager|Aisha Cole, Under twos|Greg Fenn, Pre school' },
        { brand: 'Bramble Barn', accent: '#c2410c', tagline: 'Outdoor first, screens last.', intro: 'A forest nursery and after school club on the edge of the Peak District. Children are outside every day, whatever the weather.', services: 'Forest nursery|After school club|Holiday camps', quotes: 'He comes home muddy and exhausted and happy.|They know every child by name and by mood.|The holiday camps saved our summer.', stats: '36:Places|5:Acres|4.9:Parent rating|Every day:Outside', contact: 'hello@bramblebarn.co.uk|01629 496 249|Bramble Lane, Matlock', team: 'Nell Harper, Manager|Tom Renwick, Forest lead|Eve Turner, Early years' }
      ]
    },
    {
      cat: 'Nonprofit & Charity', key: 'nonprofit', accent: '#047857', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 6, bg: '#ffffff', tint: '#effaf5',
      clients: 'River|Open Table|Common Ground|Field|Neighbours',
      faqs: [['Where does the money go?', 'Ninety four percent goes straight to projects, audited yearly.'], ['Can I volunteer?', 'Yes, there is an induction every month.']],
      plans: 'Friend,5|Supporter,15|Partner,50',
      jobs: ['Programme lead', 'Volunteer coordinator', 'Fundraiser'],
      formats: ['landing', 'brochure', 'services', 'event', 'blog', 'comingsoon'],
      businesses: [
        { brand: 'River Trust', accent: '#047857', tagline: 'A river that belongs to everyone.', intro: 'A conservation charity restoring the upper Ouse and its tributaries. We plant, survey, campaign and teach, with volunteers at the centre.', services: 'River restoration|Citizen science|Education', quotes: 'I joined a planting day and stayed for three years.|You can see the river improving from the bridge.|Small charity, serious results.', stats: '12:Kilometres restored|1,800:Volunteers|94%:Donations to projects|26:Years working', contact: 'hello@rivertrust.org.uk|01904 496 260|The Old Mill, York', team: 'Helen Ashcombe, Director|Ali Rahman, Conservation|Bea Moss, Volunteering' },
        { brand: 'Open Table', accent: '#065f46', tagline: 'A hot meal and a warm room.', intro: 'A community kitchen in Glasgow serving lunch six days a week, with no referral and no questions. Run by 140 volunteers and funded by neighbours.', services: 'Daily lunch|Community pantry|Winter shelter', quotes: 'I came for lunch and found a reason to get up.|Nobody makes you feel like a case number.|The pantry got us through a hard winter.', stats: '38,000:Meals a year|140:Volunteers|6:Days a week|0:Questions asked', contact: 'hello@opentable.org.uk|0141 496 271|12 Garscube Road, Glasgow', team: 'Daniel Osei, Manager|Fran North, Kitchen|Cal Brennan, Volunteers', event: 'Open Table supper|3 October, 18:00|12 Garscube Road, Glasgow' }
      ]
    },
    {
      cat: 'Events & Venues', key: 'events', accent: '#7c3aed', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 12, bg: '#ffffff', tint: '#f6f3ff',
      clients: 'The Long Room|Field Day|Gather|Room|Site',
      faqs: [['Can we bring our own caterer?', 'Yes, with a small kitchen fee.'], ['Is there parking?', 'No, but the station is four minutes away.']],
      plans: 'Enquiry,0|Half day,450|Full day,900',
      jobs: ['Events manager', 'Venue assistant', 'Catering lead'],
      formats: ['event', 'landing', 'pricing', 'blog', 'directory', 'comingsoon'],
      businesses: [
        { brand: 'The Long Room', accent: '#7c3aed', tagline: 'A room built for the occasion.', intro: 'A restored Georgian hall in York for weddings, conferences and dinners. Seated 120, licensed until midnight and run by people who have done it before.', services: 'Weddings|Conferences|Private dinners', quotes: 'The room did half the work, the team did the rest.|We had 110 guests and not one bottleneck.|They thought of things we had not.', stats: '120:Seated|380:Events a year|4.9:Client rating|Midnight:Licence', contact: 'events@thelongroom.co.uk|01904 496 282|1 Castlegate, York', team: 'Iona Kerr, Venue lead|Ben Ames, Events|Cara Doyle, Catering', event: 'The Long Room winter ball|12 December, 19:00|1 Castlegate, York' },
        { brand: 'Field Day', accent: '#6d28d9', tagline: 'A small festival with a long memory.', intro: 'An independent one day music and ideas festival in the Peak District for 1,200 people. Three stages, local food and a programme that respects your ears.', services: 'Live music|Talks and workshops|Local food', quotes: 'The best small festival in the north, and I have been to most.|Programming that trusts the audience.|We left with three new bands and a hangover.', stats: '1,200:Tickets|3:Stages|4.9:Audience rating|1:Day, properly done', contact: 'hello@fielddayfestival.co.uk|01629 496 293|Field Farm, Bakewell', team: 'Jo Bailey, Director|Dev Malik, Programming|Nina Shah, Operations', event: 'Field Day 2026|18 July, 12:00|Field Farm, Bakewell' }
      ]
    },
    {
      cat: 'Music & Audio', key: 'music', accent: '#6d28d9', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 14, bg: '#ffffff', tint: '#f6f3ff',
      clients: 'Low Light|North Static|Static|Tape|Room',
      faqs: [['Do you play requests?', 'Sometimes. The set is the set, but encores are negotiable.'], ['Can we use a song in a film?', 'Write to us and we will sort the licence.']],
      plans: 'Single,180|EP,650|Album,1400',
      jobs: ['Engineer', 'Tour manager', 'Label assistant'],
      formats: ['landing', 'event', 'portfolio', 'product', 'blog', 'comingsoon'],
      businesses: [
        { brand: 'Low Light', accent: '#6d28d9', tagline: 'Songs recorded in a room with a view.', intro: 'A four piece band from the Welsh borders making slow, loud music. The new album was recorded live over six days in a chapel.', services: 'Live shows|Recording|Session work', quotes: 'The album sounds like the weather outside.|They played for two hours and nobody wanted the lights up.|A band that still means it.', stats: '4:Records|38:Shows this year|4.9:Listener rating|6:Days to record', contact: 'band@lowlightmusic.co.uk|07900 496 304|Hay-on-Wye, Wales', team: 'Iwan Rees, Guitar and voice|Maya Lin, Bass|Sam Reid, Drums', products: 'New album, 24|Tour print, 18|Vinyl, 28', event: 'Low Light, live at the chapel|4 April, 20:00|Hay-on-Wye' },
        { brand: 'North Static', accent: '#5b21b6', tagline: 'A studio for people who make noise.', intro: 'A recording and mixing studio in Leeds with a live room big enough for a band and an engineer who tells you the truth.', services: 'Recording|Mixing|Mastering', quotes: 'He got a drum sound in an hour that we had chased for a year.|Mixes that sound good in a car and on a phone.|The room feels like a workshop, not a showroom.', stats: '340:Records|2:Live rooms|4.9:Artist rating|1:Engineer who cares', contact: 'studio@northstatic.co.uk|0113 496 315|Unit 8, Kirkstall, Leeds', team: 'Cal Dawson, Engineer|Rosa Ncube, Assistant|Theo Marsh, Mastering', products: 'Studio day, 280|Mixing track, 180|Master, 45', event: 'Open studio night|9 May, 19:00|Unit 8, Kirkstall, Leeds' }
      ]
    },
    {
      cat: 'Photography Studios', key: 'photography', accent: '#1f2937', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 0, bg: '#fbfaf7', tint: '#f3f1ec',
      clients: 'Field Notes|Daylight|Aperture|Frame|Print',
      faqs: [['How long until we see the photographs?', 'Six weeks for weddings, two for everything else.'], ['Can we print them ourselves?', 'Yes, the files are full resolution.']],
      plans: 'Session,280|Half day,650|Wedding,2400',
      jobs: ['Photographer', 'Retoucher', 'Studio assistant'],
      formats: ['portfolio', 'landing', 'pricing', 'blog', 'brochure', 'product'],
      businesses: [
        { brand: 'Field Notes', accent: '#1f2937', tagline: 'Light, held still.', intro: 'Documentary wedding and family photography in the north of England. No posing for six hours, just the day as it happens, edited by hand.', services: 'Weddings|Families|Editorial', quotes: 'We forgot she was there and the photographs show it.|The only wedding photos where we look like ourselves.|She caught the things we would have missed.', stats: '220:Weddings|14:Years shooting|4.9:Client rating|6:Weeks delivery', contact: 'hello@fieldnotes.photo|07700 496 326|Hexham, Northumberland', team: 'Mara Ellis, Photographer|Jonah Reed, Second shooter|Iris Chan, Albums', products: 'Wedding collection, 2400|Family session, 480|Print box, 180' },
        { brand: 'Daylight Studio', accent: '#111827', tagline: 'Product photographs that sell the thing.', intro: 'A commercial photography studio in Birmingham for small brands: packshots, lifestyle images and the retouching that makes them usable everywhere.', services: 'Packshots|Lifestyle|Retouching', quotes: 'Our conversion rate went up the week the new images went live.|They made a boring object look desirable.|Fast, tidy files, no fuss.', stats: '1,600:Products shot|48 hr:Turnaround|4.9:Client rating|3:Studios', contact: 'studio@daylight.photo|0121 496 337|45 Fazeley Street, Birmingham', team: 'Rosa Ncube, Lead photographer|Sam Ojo, Retoucher|Lou Bell, Producer', products: 'Packshot set, 480|Lifestyle half day, 950|Retouch per image, 35' }
      ]
    },
    {
      cat: 'Travel & Stays', key: 'travelstays', accent: '#0e7490', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 10, bg: '#ffffff', tint: '#effafd',
      clients: 'Slow North|The Long Way|Coast|Field|Stay',
      faqs: [['Are dogs allowed?', 'At the cabins, yes. On group trips, ask first.'], ['What if the weather turns?', 'We change the plan. The walking is optional.']],
      plans: 'Two nights,320|Five nights,760|Group,1200',
      jobs: ['Guide', 'Operations coordinator', 'Host'],
      formats: ['landing', 'brochure', 'booking', 'blog', 'directory', 'portfolio'],
      businesses: [
        { brand: 'Slow North', accent: '#0e7490', tagline: 'A cabin, a coast and nothing urgent.', intro: 'Three self catering cabins on the Northumberland coast for people who want a fire, a walk and no schedule. Minimum two nights, dogs welcome.', services: 'Coastal cabins|Walking breaks|Group stays', quotes: 'We did nothing for three days and it was perfect.|The cabin had everything and nothing extra.|Booked again for October before we left.', stats: '3:Cabins|2:Night minimum|4.9:Guest rating|Dogs:Welcome', contact: 'stay@slownorth.co.uk|01665 496 348|Beadnell, Northumberland', team: 'Ella Stone, Host|Tom Bell, Housekeeping|Erin Shaw, Walks' },
        { brand: 'The Long Way', accent: '#155e75', tagline: 'Small group journeys, slowly.', intro: 'Guided walking and food trips in Portugal, Spain and the Welsh borders. Twelve people maximum, local guides and time built in to do nothing.', services: 'Walking trips|Food journeys|Private groups', quotes: 'The right amount of walking and the right amount of lunch.|Our guide knew every farmer on the route.|The first group trip I have not wanted to escape.', stats: '12:Travellers maximum|18:Years guiding|4.9:Guest rating|3:Countries', contact: 'hello@thelongway.co.uk|029 496 359|Cardiff, Wales', team: 'Rafi Noor, Guide|Iris Lamont, Operations|Maya Rao, Food', event: 'The Welsh borders, five days|14 May, 09:00|Hay-on-Wye' }
      ]
    },
    {
      cat: 'Pets & Veterinary', key: 'pets', accent: '#65a30d', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 14, bg: '#ffffff', tint: '#f6fbe9',
      clients: 'Paws|Bark|Bone|Pine|Vet',
      faqs: [['Do you take emergencies?', 'Yes, until 22:00, then the out of hours line.'], ['Can I pay monthly?', 'Yes, for routine care plans.']],
      plans: 'Consult,45|Dental,180|Groom,40',
      jobs: ['Veterinary nurse', 'Groomer', 'Practice manager'],
      formats: ['landing', 'brochure', 'services', 'pricing', 'booking', 'product'],
      businesses: [
        { brand: 'Paws & Pine', accent: '#65a30d', tagline: 'A vet practice that explains things.', intro: 'A small animal practice in Stirling with longer appointments, transparent prices and a garden the dogs can use while they wait.', services: 'Routine care|Dentistry|Surgery', quotes: 'They treated our anxious dog like a member of their own family.|The bill was exactly what they quoted.|The first vet where I did not feel rushed.', stats: '6,200:Patients|9:Vets and nurses|4.9:Client rating|20 min:Standard appointment', contact: 'hello@pawsandpine.co.uk|01786 496 370|4 Craigs Roundabout, Stirling', team: 'Dr Lena Okafor, Vet|Nina Patel, Nursing lead|Owen Bell, Surgery' },
        { brand: 'Bark & Bone', accent: '#4d7c0f', tagline: 'Food, beds and the good stuff.', intro: 'A pet shop in Bristol selling food we would feed our own dogs, beds that last and a grooming room out back.', services: 'Natural food|Grooming|Beds and leads', quotes: 'The only food that settled our spaniel’s stomach.|Grooming that leaves the dog happy, not traumatised.|They remembered his name and his allergies.', stats: '3,400:Regular customers|2:Groomers|4.9:Rating|Local:Suppliers', contact: 'shop@barkandbone.co.uk|0117 496 381|18 North Street, Bristol', team: 'Maya Rao, Owner|Greg Fenn, Groomer|Ruth Lin, Nutrition', products: 'Grain free food, 24|Orthopaedic bed, 65|Hemp collar, 28|Groom session, 40' }
      ]
    },
    {
      cat: 'Automotive', key: 'automotive', accent: '#b91c1c', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 6, bg: '#ffffff', tint: '#fdf1f1',
      clients: 'Redline|Coast|Motor|Garage|Drive',
      faqs: [['Do you work on modern cars?', 'Yes, servicing and diagnostics on most makes.'], ['Can I wait while it is done?', 'Yes, there is a room with coffee and wifi.']],
      plans: 'Service,240|MOT,55|Diagnostics,75',
      jobs: ['Technician', 'Service adviser', 'Bodywork specialist'],
      formats: ['landing', 'brochure', 'services', 'pricing', 'product', 'careers'],
      businesses: [
        { brand: 'Redline Motors', accent: '#b91c1c', tagline: 'Cars serviced by people who explain.', intro: 'An independent garage in Coventry for servicing, MOTs and diagnostics on older cars. We show you the worn part and quote before we touch it.', services: 'Servicing and MOT|Diagnostics|Brakes and suspension', quotes: 'They showed me the worn bush instead of just billing me.|Half the price of the main dealer and better care.|The only garage that has never invented a fault.', stats: '4,100:Services a year|26:Years trading|4.9:Review rating|No:Upfront quote surprises', contact: 'hello@redlinemotors.co.uk|024 496 392|7 Foleshill Road, Coventry', team: 'Pete Voss, Owner|Ali Rahman, Diagnostics|Kate Doyle, Service desk', products: 'Full service, 240|MOT and service, 310|Detailing, 120' },
        { brand: 'Coast Auto Works', accent: '#991b1b', tagline: 'Kept on the road, not sold up.', intro: 'A family garage near Poole specialising in classic and everyday cars, with a bodywork bay and a loan car for longer jobs.', services: 'Classic servicing|Bodywork|MOT preparation', quotes: 'They kept a 1972 car going that three others gave up on.|The estimate was the invoice.|A garage that treats an old car like it matters.', stats: '38:Years trading|2:Loan cars|4.8:Review rating|Classic:Specialists', contact: 'workshop@coastauto.co.uk|01202 496 403|2 Cabot Lane, Poole', team: 'Ben Cole, Owner|Sofia Grant, Bodywork|Eli Marsh, Classics', products: 'Full service, 240|MOT and service, 310|Detailing, 120' }
      ]
    }
  ];
  function faqText(b, s) {
    var f = (s.faqs && s.faqs.length >= 2) ? s.faqs : [['How do we start?', 'Get in touch and we will talk it through.'], ['What does it cost?', 'A clear quote before any work begins.']];
    return 'Common questions|What people ask before they start.|' + f[0][0] + '|' + f[0][1] + '|' + f[1][0] + '|' + f[1][1];
  }
  function footerText(b) { return b.brand + ' 2026|Privacy|Contact'; }
  function svcAt(b, i) { var a = serviceList(b); return a[i] || a[0] || b.tagline; }

  function fLanding(b, s) {
    return { els: [
      E('navbarLight', b.brand + '|What we do|About|Contact'),
      E('heroSplit', b.tagline + '\n' + b.intro, { src: photo(b, 'hero') }),
      E('logoCloud', s.clients),
      E('featureGrid3', b.services),
      E('statsRow', b.stats),
      E('testimonialGrid', b.quotes),
      E('ctaSection', 'Talk to ' + b.brand + '\n' + b.tagline),
      E('footer', b.brand + ' 2026.|Privacy|Terms')
    ] };
  }

  function fBrochure(b, s) {
    return { els: [
      E('navbar', b.brand + '|What we do|About|Contact'),
      E('heroCenter', b.tagline + '\n' + b.intro),
      E('sectionIntro', 'What we do\n' + b.intro),
      E('cols3', b.services),
      E('splitFeature', b.tagline + '\n' + b.intro, { src: photo(b, 'side') }),
      E('gallery3'),
      E('testimonialGrid', b.quotes),
      E('contactSplit', touch(b)),
      E('footerMinimal', footerText(b))
    ] };
  }

  function fServices(b, s) {
    var c = contactOf(b);
    return { pages: [
      { name: 'Home', slug: 'home', els: [
        E('pagenav', b.brand),
        E('heroMinimal', b.tagline + '\n' + b.intro),
        E('sectionIntro', 'What we do\n' + b.intro),
        E('cols3', b.services),
        E('testimonialLarge', quote(b, 0) + '\n' + quote(b, 1)),
        E('splitCTA', 'Ready to start|' + b.tagline + '|Get in touch'),
        E('footerMinimal', footerText(b))
      ] },
      { name: 'Services', slug: 'services', els: [
        E('pagenav', b.brand),
        E('heroMinimal', 'Services\n' + serviceList(b).join(', ')),
        E('featureRows', svcAt(b, 0) + '\n' + b.tagline + '|' + svcAt(b, 1) + '\n' + b.intro),
        E('pricing3', s.plans),
        E('faqTwoCol', faqText(b, s)),
        E('ctaBanner', 'Ready when you are\n' + b.tagline),
        E('footerMinimal', footerText(b))
      ] },
      { name: 'About', slug: 'about', els: [
        E('pagenav', b.brand),
        E('heroEditorial', b.tagline + '\n' + b.intro),
        E('sectionIntro', 'How we work\n' + quote(b, 2)),
        E('teamGrid', b.team),
        E('timelineSection', 'How we started|What changed|Where we are now'),
        E('statsRow', b.stats),
        E('footerMinimal', footerText(b))
      ] },
      { name: 'Contact', slug: 'contact', els: [
        E('pagenav', b.brand),
        E('contactSplit', touch(b)),
        E('formContact'),
        E('map', c.address),
        E('openingHours', hoursOf(b, s)),
        E('footerMinimal', footerText(b))
      ] }
    ] };
  }

  function fPricing(b, s) {
    return { els: [
      E('navbar', b.brand + '|Pricing|What we do|Contact'),
      E('heroCenter', 'Simple pricing, no surprises\n' + b.tagline),
      E('pricing3', s.plans),
      E('tablePricing'),
      E('checklist', b.services),
      E('faqTwoCol', faqText(b, s)),
      E('ctaBanner', 'Not sure which one\n' + b.tagline),
      E('footer', b.brand + ' 2026.|Privacy|Terms')
    ] };
  }

  function fPortfolio(b, s) {
    var c = contactOf(b);
    return { pages: [
      { name: 'Home', slug: 'home', els: [
        E('navbarCenter', b.brand + '|Work|Studio|Journal|Contact'),
        E('heroEditorial', b.tagline + '\n' + b.intro),
        E('galleryMasonry'),
        E('caseStudyCard', svcAt(b, 0) + ', a calmer way|' + b.tagline + '|62%|Less time on admin|3x|Faster response'),
        E('awardRow', 'Best in ' + s.key + ', 2026|Regional design awards, shortlist|Client choice, 2025'),
        E('pressLogos', s.clients),
        E('contactSplit', touch(b)),
        E('footerColumns', b.brand + '|Studio|About|Journal|Approach|Work|Selected projects|Case studies|Contact|' + c.email)
      ] },
      { name: 'Work', slug: 'work', els: [
        E('pagenav', b.brand),
        E('heroMinimal', 'Selected work\n' + b.tagline),
        E('gallery3'),
        E('gallery4'),
        E('testimonialLarge', quote(b, 0) + '\n' + quote(b, 1)),
        E('splitCTA', 'Start a project|' + b.tagline + '|Talk to us'),
        E('footerMinimal', footerText(b))
      ] },
      { name: 'Studio', slug: 'studio', els: [
        E('pagenav', b.brand),
        E('heroMinimal', 'The studio\n' + b.intro),
        E('sectionIntro', 'How we work\n' + quote(b, 2)),
        E('teamGrid', b.team),
        E('processSection', b.services),
        E('logoMarquee', s.clients),
        E('footerMinimal', footerText(b))
      ] }
    ] };
  }

  function fBlog(b, s) {
    var p = postsOf(b);
    return { pages: [
      { name: 'Home', slug: 'home', els: [
        E('pagenav', b.brand),
        E('blogHero', p[0] + '\n' + b.intro + '|' + s.key + '|6 minute read'),
        E('blogGrid', p.join('|')),
        E('newsletterInline', 'Get the next note from ' + b.brand + '.'),
        E('trustStrip', 'Written by ' + b.brand + '|No tracking|Free to read'),
        E('footerMinimal', footerText(b))
      ] },
      { name: 'Journal', slug: 'journal', els: [
        E('pagenav', b.brand),
        E('blogList', p.concat(['A year of writing, honestly']).join('|')),
        E('archiveList', '2026|' + p[0] + '|2025|' + p[1] + '|2024|' + p[2]),
        E('newsletterSignup', 'A letter from ' + b.brand + '\nOne considered note a month, no noise and no tracking.'),
        E('ctaBanner', 'Read the latest first\n' + b.tagline),
        E('footerMinimal', footerText(b))
      ] },
      { name: 'Article', slug: 'article', els: [
        E('pagenav', b.brand),
        E('articleBody', p[0] + '\n' + b.intro + '|The short version\n' + b.tagline + ' ' + quote(b, 0) + '|What to do next\n' + quote(b, 1)),
        E('authorBio', b.brand + ' writes about ' + serviceList(b).join(', ').toLowerCase() + ' and the details that survive a deadline.'),
        E('relatedPosts', p.join('|')),
        E('newsletterSignup', 'A letter from ' + b.brand + '\nOne considered note a month, no noise and no tracking.'),
        E('footerMinimal', footerText(b))
      ] }
    ] };
  }

  function fMenu(b, s) {
    return { els: [
      E('pagenav', b.brand),
      E('heroMinimal', b.tagline + '\n' + b.intro),
      E('menuList', menuOf(b)),
      E('gallery3'),
      E('openingHours', hoursOf(b, s)),
      E('map', contactOf(b).address),
      E('contactSplit', touch(b)),
      E('footerMinimal', footerText(b))
    ] };
  }

  function fBooking(b, s) {
    return { els: [
      E('navbar', b.brand + '|Booking|What we do|Contact'),
      E('heroCenter', 'Book with ' + b.brand + '\n' + b.tagline),
      E('formBooking', 'Book with ' + b.brand),
      E('checklist', b.services),
      E('testimonialGrid', b.quotes),
      E('faqBlock', 'Common questions\n' + faqText(b, s).split('|')[1]),
      E('contactCard', touch(b).split('|').slice(0, 2).join('\n')),
      E('footer', b.brand + ' 2026.|Privacy|Terms')
    ] };
  }

  function fEvent(b, s) {
    var ev = eventOf(b);
    return { els: [
      E('navbar', b.brand + '|Event|Venue|Contact'),
      E('heroImage', ev.title + '\n' + b.tagline, { src: photo(b, 'event') }),
      E('detailsGrid', 'When|' + ev.when + '|Where|' + ev.where + '|Who|' + b.brand + '|Tickets|From 12'),
      E('timelineSection', 'Doors|Welcome|Main programme'),
      E('eventCard', ev.title + '\n' + ev.when + ', ' + ev.where),
      E('formBooking', 'Book for ' + ev.title),
      E('faqBlock', 'Before you book\nTimes, tickets, access and what happens if it rains.'),
      E('footer', b.brand + ' 2026.|Privacy|Terms')
    ] };
  }

  function fCourse(b, s) {
    var sv = serviceList(b);
    return { pages: [
      { name: 'Home', slug: 'home', els: [
        E('navbar', b.brand + '|Course|About|Apply'),
        E('heroSplit', b.tagline + '\n' + b.intro, { src: photo(b, 'course') }),
        E('courseCard', sv[0] + ' in practice\n' + b.tagline),
        E('stepsSection', b.services),
        E('readingList', 'Week 1, ' + sv[0] + '|Week 2, ' + sv[1] + '|Week 3, ' + sv[2]),
        E('pricing3', s.plans),
        E('faqBlock', 'Common questions\n' + faqText(b, s).split('|')[1]),
        E('footer', b.brand + ' 2026.|Privacy|Terms')
      ] },
      { name: 'Course', slug: 'course', els: [
        E('pagenav', b.brand),
        E('heroMinimal', sv[0] + ' in practice\n' + b.intro),
        E('sectionIntro', 'How the course works\n' + quote(b, 0)),
        E('timelineSection', 'Foundations|Practice|Final project'),
        E('readingList', 'Week 1, ' + sv[0] + '|Week 2, ' + sv[1] + '|Week 3, ' + sv[2]),
        E('ctaBanner', 'Next cohort\n' + b.tagline),
        E('footerMinimal', footerText(b))
      ] },
      { name: 'Apply', slug: 'apply', els: [
        E('pagenav', b.brand),
        E('contactSplit', touch(b)),
        E('formContact'),
        E('faqBlock', 'Common questions\n' + faqText(b, s).split('|')[1]),
        E('ctaBanner', 'Questions before applying\n' + b.tagline),
        E('footerMinimal', footerText(b))
      ] }
    ] };
  }

  function fProduct(b, s) {
    var pr = productsOf(b), first = pr[0] || ['House blend', '12'];
    var c = contactOf(b);
    return { els: [
      E('navbarMinimal', b.brand + '|Shop'),
      E('heroProduct', first[0] + '\n' + b.intro + '\n' + first[1]),
      E('productGallery'),
      E('detailsGrid', 'Included|' + svcAt(b, 0) + '|Delivery|Two working days|Returns|Thirty days|Made in|' + cityOf(b)),
      E('reviewSummary', ratingOf(b) + '|Based on 148 verified reviews'),
      E('trustBadges', 'Secure checkout|Free returns|Support seven days'),
      E('productGrid', pr.map(function (x) { return x[0] + ', ' + x[1]; }).join('|')),
      E('footerMinimal', b.brand + ' 2026|Privacy|Contact')
    ] };
  }

  function fHelp(b, s) {
    var f = (s.faqs && s.faqs[0]) || ['How do we start?', 'Get in touch and we will talk it through.'];
    var c = contactOf(b);
    var body = 'Getting started\n' + b.intro + '|What you need\n' + b.tagline + ' ' + quote(b, 0) + '|Still stuck\nWrite to ' + c.email + '. We answer within one working day.';
    return { pages: [
      { name: 'Help', slug: 'help', els: [
        E('pagenav', b.brand),
        E('sidebarLayout', 'On this page|' + b.tagline),
        E('accordion', f[0] + '\n' + f[1]),
        E('articleBody', body),
        E('contactCard', 'Talk to support\nWe reply within one working day.'),
        E('footerMinimal', footerText(b))
      ] },
      { name: 'Guide', slug: 'guide', els: [
        E('pagenav', b.brand),
        E('heroMinimal', 'The short guide\n' + b.tagline),
        E('articleBody', body),
        E('accordion', f[0] + '\n' + f[1]),
        E('contactCard', 'Still stuck\nWrite to ' + c.email + '.'),
        E('footerMinimal', footerText(b))
      ] }
    ] };
  }

  function fLegal(b, s) {
    var c = contactOf(b);
    var body = 'Who we are\n' + b.brand + ' is a ' + s.cat.toLowerCase() + ' business based in ' + cityOf(b) + '. ' + b.intro + '|What this page covers\nThis page explains what information a website like this collects, why it is collected and how you can ask for a copy or ask for it to be removed.|How to contact us\nWrite to ' + c.email + ' or call ' + c.phone + '. We answer within one working day.';
    return { els: [
      E('pagenav', b.brand),
      E('heroMinimal', 'Privacy and terms\n' + b.tagline),
      E('articleBody', body),
      E('faqBlock', 'Common questions\nWhat we collect, how long we keep it and how to ask for a copy.'),
      E('contactSplit', touch(b)),
      E('footerMinimal', footerText(b))
    ] };
  }

  function fComingSoon(b, s) {
    return { els: [
      E('heroDark', b.tagline + '\n' + b.intro),
      E('countdown', b.brand + ' opens soon'),
      E('waitlist', 'Be first through the door\nJoin the list for ' + b.brand + ' and hear when booking opens.'),
      E('newsletterInline', 'One note when we open, and nothing else.'),
      E('trustStrip', 'No account needed|Nothing is shared|Leave any time'),
      E('footerMinimal', footerText(b))
    ] };
  }

  function fDirectory(b, s) {
    return { els: [
      E('navbar', b.brand + '|Directory|About|Contact'),
      E('heroCenter', b.tagline + '\n' + b.intro),
      E('gallery3'),
      E('blogList', serviceList(b).concat(['Seasonal and one off work']).join('|')),
      E('detailsGrid', 'Email|' + contactOf(b).email + '|Phone|' + contactOf(b).phone + '|Where|' + contactOf(b).address + '|Opening|' + hoursOf(b, s).split('|')[0]),
      E('contactSplit', touch(b)),
      E('footer', b.brand + ' 2026.|Privacy|Terms')
    ] };
  }

  function fCareers(b, s) {
    var jobs = jobsOf(b, s);
    return { pages: [
      { name: 'Careers', slug: 'careers', els: [
        E('pagenav', b.brand),
        E('heroMinimal', 'Work with ' + b.brand + '\n' + b.tagline),
        E('sectionIntro', 'The people behind the work\n' + b.intro),
        E('teamSection', 'Small, senior and close to the details|' + quote(b, 0)),
        E('careerSection', careerText(b, s)),
        E('applicationForm', 'Apply to ' + b.brand + '\n' + jobs[0]),
        E('footerMinimal', footerText(b))
      ] },
      { name: 'Roles', slug: 'roles', els: [
        E('pagenav', b.brand),
        E('heroMinimal', 'Open roles\n' + b.tagline),
        E('careerSection', careerText(b, s)),
        E('checklist', b.services),
        E('applicationForm', 'Apply to ' + b.brand + '\n' + jobs[1]),
        E('faqBlock', 'Before you apply\nWhat the process looks like, how long it takes and what we ask for.'),
        E('footerMinimal', footerText(b))
      ] }
    ] };
  }

  var FMT = {
    landing: { label: 'landing page', tag: 'landing', desc: function (b) { return 'A complete landing page for ' + b.brand + ' with a split hero, proof and one clear action.'; }, build: fLanding },
    brochure: { label: 'one page site', tag: 'one page', desc: function (b) { return 'A single scrolling site for ' + b.brand + ', with services, photographs and contact details on one page.'; }, build: fBrochure },
    services: { label: 'services site', tag: 'services', desc: function (b) { return 'A four page site for ' + b.brand + ' with services, pricing, team and contact pages.'; }, build: fServices },
    pricing: { label: 'pricing page', tag: 'pricing', desc: function (b) { return 'A clear pricing page for ' + b.brand + ' with three plans, a comparison table and answers.'; }, build: fPricing },
    portfolio: { label: 'portfolio site', tag: 'portfolio', desc: function (b) { return 'A three page portfolio for ' + b.brand + ' with selected work, a studio page and contact details.'; }, build: fPortfolio },
    blog: { label: 'journal site', tag: 'journal', desc: function (b) { return 'A journal for ' + b.brand + ' with a home page, an archive and a full article layout.'; }, build: fBlog },
    menu: { label: 'menu page', tag: 'menu', desc: function (b) { return 'A menu page for ' + b.brand + ' with prices, photographs, opening hours and a map.'; }, build: fMenu },
    booking: { label: 'booking page', tag: 'booking', desc: function (b) { return 'A booking page for ' + b.brand + ' with a form, what to expect and common answers.'; }, build: fBooking },
    event: { label: 'event page', tag: 'event', desc: function (b) { return 'An event page for ' + b.brand + ' with the schedule, location, booking form and practical notes.'; }, build: fEvent },
    course: { label: 'course site', tag: 'course', desc: function (b) { return 'A three page course site for ' + b.brand + ' with the programme, reading list and an application page.'; }, build: fCourse },
    product: { label: 'product page', tag: 'product', desc: function (b) { return 'A product page for ' + b.brand + ' with a gallery, details, reviews and related items.'; }, build: fProduct },
    help: { label: 'help centre', tag: 'help', desc: function (b) { return 'A help centre for ' + b.brand + ' with a guide, common answers and a clear support route.'; }, build: fHelp },
    legal: { label: 'legal page', tag: 'legal', desc: function (b) { return 'A plain legal page for ' + b.brand + ' covering privacy, terms and how to get in touch.'; }, build: fLegal },
    comingsoon: { label: 'coming soon page', tag: 'launch', desc: function (b) { return 'A coming soon page for ' + b.brand + ' with a countdown, waitlist and newsletter signup.'; }, build: fComingSoon },
    directory: { label: 'directory site', tag: 'directory', desc: function (b) { return 'A directory site for ' + b.brand + ' with a catalogue, categories and contact details.'; }, build: fDirectory },
    careers: { label: 'careers site', tag: 'careers', desc: function (b) { return 'A two page careers site for ' + b.brand + ' with the team, open roles and an application form.'; }, build: fCareers }
  };

  var existing = {}, seen = {}, added = [], businessCount = 0, skipped = 0;
  TPL.forEach(function (t) { if (t && t.name) existing[t.name] = 1; });

  SECTORS.forEach(function (s) {
    THEMES[s.cat] = { accent: s.accent, head: s.head, body: s.body, radius: s.radius, bg: s.bg, tint: s.tint };
    s.businesses.forEach(function (b, bi) {
      businessCount++;
      b.key = String(b.brand).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || ('biz' + businessCount);
      b.rating = ratingOf(b);
      var picks = [], start = (bi * 2) % s.formats.length, want = businessCount <= 36 ? 4 : 3;
      for (var i = 0; i < s.formats.length && picks.length < want; i++) {
        var fid = s.formats[(start + i) % s.formats.length];
        if (picks.indexOf(fid) < 0) picks.push(fid);
      }
      picks.forEach(function (fid) {
        if (added.length >= MAX) return;
        var f = FMT[fid]; if (!f) return;
        var name = b.brand + ' ' + f.label;
        if (existing[name] || seen[name]) return;
        var built = f.build(b, s);
        var pages = built.pages || null, els = built.els || [];
        function valid(arr) {
          for (var j = 0; j < arr.length; j++) {
            if (!arr[j] || !Object.prototype.hasOwnProperty.call(REG, arr[j][0])) return false;
          }
          return true;
        }
        if (pages) {
          if (pages.length < 1 || pages.some(function (p) { return !p.els || p.els.length < 5; })) { skipped++; return; }
          if (!pages.every(function (p) { return valid(p.els); })) { skipped++; return; }
        } else {
          if (els.length < 5 || !valid(els)) { skipped++; return; }
        }
        var tpl = {
          cat: s.cat, name: name, desc: f.desc(b),
          tags: [s.key, f.tag, 'complete'],
          theme: { accent: b.accent || s.accent, head: s.head, body: s.body, radius: s.radius, bg: s.bg, tint: s.tint },
          'new': true
        };
        if (pages) {
          pages.forEach(function (p) {
            if (!p.title) p.title = p.name + ' | ' + b.brand;
            if (!p.desc) p.desc = b.tagline;
          });
          tpl.pages = pages;
        } else tpl.els = els;
        added.push(tpl); seen[name] = 1; existing[name] = 1; TPL.push(tpl);
      });
    });
  });

  window.WFTemplates = { added: added.length, total: TPL.length, skipped: skipped, categories: SECTORS.length };
  try { window.dispatchEvent(new Event('wftemplates-ready')); } catch (e) {}
})();
