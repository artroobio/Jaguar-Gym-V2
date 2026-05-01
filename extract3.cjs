const fs = require('fs');
const cheerio = require('cheerio');
const html = fs.readFileSync('public/technogym-original.html', 'utf8');
const $ = cheerio.load(html);

const result = {};
let currentHeading = null;
let currentData = null;

// Iterate through all elements inside the main react-target or body
$('*').each((i, el) => {
    if (el.tagName === 'h2') {
        const heading = $(el).text().trim().replace(/\s+/g, ' ');
        if (["Group cardio experiences", "Your industry, our solutions", "Join the fitness elite", "More equipment for your gym"].includes(heading)) {
            currentHeading = heading;
            currentData = { texts: [], images: [], links: [] };
            result[heading] = currentData;
        } else {
            currentHeading = null; // stop collecting for previous heading
        }
    } else if (currentHeading) {
        if (el.tagName === 'p' || el.tagName === 'h3' || el.tagName === 'span') {
            const txt = $(el).text().trim().replace(/\s+/g, ' ');
            if (txt && !currentData.texts.includes(txt) && txt !== currentHeading) {
                currentData.texts.push(txt);
            }
        } else if (el.tagName === 'img') {
            const src = $(el).attr('src');
            if (src && !src.includes('data:image') && !currentData.images.includes(src)) {
                currentData.images.push(src);
            }
        } else if (el.tagName === 'a') {
            const href = $(el).attr('href');
            const label = $(el).text().trim().replace(/\s+/g, ' ');
            if (href && label && !currentData.links.find(l => l.href === href)) {
                currentData.links.push({label, href});
            }
        }
    }
});

fs.writeFileSync('missing_sections.json', JSON.stringify(result, null, 2));
console.log("Done extract 3");
