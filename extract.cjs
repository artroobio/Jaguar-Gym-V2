const fs = require('fs');
const cheerio = require('cheerio');
const html = fs.readFileSync('src/pages/technogym-business.html', 'utf8');
const $ = cheerio.load(html);

const content = {
    h1: [],
    h2: [],
    images: [],
    sections: []
};

$('h1').each((i, el) => content.h1.push($(el).text().trim()));
$('h2').each((i, el) => content.h2.push($(el).text().trim()));

$('img').each((i, el) => {
    const src = $(el).attr('src');
    if (src && !src.includes('data:image')) {
        content.images.push(src);
    }
});

// Try to extract logical sections based on section tags or major wrappers
$('section, .section, div[id]').each((i, el) => {
    const sectionText = $(el).text().trim().replace(/\s+/g, ' ').substring(0, 100);
    if (sectionText) {
        content.sections.push(sectionText);
    }
});

fs.writeFileSync('page_structure.json', JSON.stringify(content, null, 2));
console.log("Done extracting");
