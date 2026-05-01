const fs = require('fs');
const cheerio = require('cheerio');
const html = fs.readFileSync('public/technogym-original.html', 'utf8');
const $ = cheerio.load(html);

const result = {};

$('h2').each((i, el) => {
    const heading = $(el).text().trim().replace(/\s+/g, ' ');
    if ([
        "Group cardio experiences", 
        "Your industry, our solutions", 
        "Join the fitness elite", 
        "More equipment for your gym"
    ].includes(heading)) {
        
        const sectionData = { texts: [], images: [], links: [] };
        // Assuming the parent or an ancestor holds the section
        const section = $(el).closest('section').length ? $(el).closest('section') : $(el).parent().parent();
        
        section.find('h3, p, span, .text').each((j, t) => {
            const txt = $(t).text().trim().replace(/\s+/g, ' ');
            if (txt && !sectionData.texts.includes(txt) && txt !== heading) {
                sectionData.texts.push(txt);
            }
        });
        
        section.find('img').each((j, img) => {
            const src = $(img).attr('src');
            if (src && !src.includes('data:image') && !sectionData.images.includes(src)) {
                sectionData.images.push(src);
            }
        });
        
        section.find('a').each((j, a) => {
            const href = $(a).attr('href');
            const label = $(a).text().trim().replace(/\s+/g, ' ');
            if (href && label) {
                sectionData.links.push({label, href});
            }
        });
        
        result[heading] = sectionData;
    }
});

fs.writeFileSync('missing_sections.json', JSON.stringify(result, null, 2));
console.log("Done");
