"""Search-engine set-up for the website pages (not the game):
static pages per language, titles and descriptions, canonical and hreflang links,
Open Graph / Twitter cards, JSON-LD structured data, sitemap.xml and robots.txt.

SITE_URL must be the address the site is published at (no trailing slash). Set it
with the SITE_URL environment variable when building, e.g.
    SITE_URL=https://staging.example.org python tools/build-site.py  (defaults to https://sawari.airacode.online)
"""
import html
import json
import os
import re
from datetime import date

SITE_URL = os.environ.get('SITE_URL', 'https://sawari.airacode.online').rstrip('/')
# who makes Sawari: AiraCode Technologies (named in structured data, the footer and llms.txt)
MAKER = {
    '@type': 'Organization', '@id': 'https://www.airacode.online/#organization', 'name': 'AiraCode Technologies', 'alternateName': 'AIRACODE',
    'url': 'https://www.airacode.online/', 'logo': 'https://www.airacode.online/logo-icon.png',
    # its official profiles (from airacode.online): the same organisation elsewhere on the web
    'sameAs': ['https://www.instagram.com/airacode_technologies/', 'https://github.com/AiraCode-Technologies'],
}
LANGS = ['en', 'hi', 'ur', 'te', 'kn', 'mr']
DIR = {'en': 'ltr', 'hi': 'ltr', 'ur': 'rtl', 'te': 'ltr', 'kn': 'ltr', 'mr': 'ltr'}
LOCALE = {'en': 'en_IN', 'hi': 'hi_IN', 'ur': 'ur_IN', 'te': 'te_IN', 'kn': 'kn_IN', 'mr': 'mr_IN'}
NATIVE = {'en': ('English', 'English'), 'hi': ('हिन्दी', 'Hindi'), 'ur': ('اردو', 'Urdu'), 'te': ('తెలుగు', 'Telugu'), 'kn': ('ಕನ್ನಡ', 'Kannada'), 'mr': ('मराठी', 'Marathi')}
SLUGS = ['index', 'routes', 'features', 'about']

# Page titles (under 60 characters, the main search phrase first) per language.
TITLE = {
    'index': {
        'en': 'Sawari: Driving Simulator for Hyderabad, Bengaluru, Mumbai',
        'hi': 'Sawari: हैदराबाद, बेंगलुरु, मुंबई की सड़कों पर ड्राइविंग सिम्युलेटर',
        'ur': 'Sawari: حیدرآباد، بنگلورو، ممبئی کی سڑکوں پر ڈرائیونگ سمیولیٹر',
        'te': 'Sawari: హైదరాబాద్, బెంగళూరు, ముంబై రోడ్లపై డ్రైవింగ్ సిమ్యులేటర్',
        'kn': 'Sawari: ಹೈದರಾಬಾದ್, ಬೆಂಗಳೂರು, ಮುಂಬೈ ರಸ್ತೆಗಳಲ್ಲಿ ಡ್ರೈವಿಂಗ್ ಸಿಮ್ಯುಲೇಟರ್',
        'mr': 'Sawari: हैदराबाद, बेंगळुरू, मुंबईच्या रस्त्यांवर ड्रायव्हिंग सिम्युलेटर',
    },
    'routes': {
        'en': 'Driving Routes: Hyderabad, Bengaluru and Mumbai | Sawari',
        'hi': 'ड्राइविंग रूट: हैदराबाद, बेंगलुरु और मुंबई | Sawari',
        'ur': 'ڈرائیونگ روٹس: حیدرآباد، بنگلورو اور ممبئی | Sawari',
        'te': 'డ్రైవింగ్ రూట్లు: హైదరాబాద్, బెంగళూరు, ముంబై | Sawari',
        'kn': 'ಡ್ರೈವಿಂಗ್ ರೂಟ್\u200cಗಳು: ಹೈದರಾಬಾದ್, ಬೆಂಗಳೂರು, ಮುಂಬೈ | Sawari',
        'mr': 'ड्रायव्हिंग रूट्स: हैदराबाद, बेंगळुरू आणि मुंबई | Sawari',
    },
    'features': {
        'en': 'Driving Simulator Features: Traffic, Physics, Night | Sawari',
        'hi': 'सिम्युलेटर की विशेषताएँ: ट्रैफ़िक, फ़िज़िक्स, रात | Sawari',
        'ur': 'ڈرائیونگ سمیولیٹر کی خصوصیات: ٹریفک، فزکس، رات | Sawari',
        'te': 'సిమ్యులేటర్ ఫీచర్లు: ట్రాఫిక్, ఫిజిక్స్, రాత్రి | Sawari',
        'kn': 'ಸಿಮ್ಯುಲೇಟರ್ ವೈಶಿಷ್ಟ್ಯಗಳು: ಟ್ರಾಫಿಕ್, ಫಿಸಿಕ್ಸ್, ರಾತ್ರಿ | Sawari',
        'mr': 'सिम्युलेटरची वैशिष्ट्ये: वाहतूक, फिजिक्स, रात्र | Sawari',
    },
    'about': {
        'en': 'About Sawari and FAQ: Driving Practice in Indian Cities',
        'hi': 'Sawari के बारे में और सवाल: भारतीय शहरों में ड्राइविंग अभ्यास',
        'ur': 'Sawari کا تعارف اور سوالات: بھارتی شہروں میں ڈرائیونگ کی مشق',
        'te': 'Sawari పరిచయం, ప్రశ్నలు: భారత నగరాల్లో డ్రైవింగ్ సాధన',
        'kn': 'Sawari ಪರಿಚಯ, ಪ್ರಶ್ನೆಗಳು: ಭಾರತದ ನಗರಗಳಲ್ಲಿ ಡ್ರೈವಿಂಗ್ ಅಭ್ಯಾಸ',
        'mr': 'Sawari ची ओळख आणि प्रश्न: भारतीय शहरांत ड्रायव्हिंगचा सराव',
    },
}

# Meta descriptions (about 140-160 characters) per language.
DESC = {
    'index': {
        'en': 'Practise driving on real Hyderabad, Bengaluru and Mumbai roads in your browser. A free 3D simulator with fifteen routes, local traffic and guided lessons.',
        'hi': 'अपने ब्राउज़र में हैदराबाद, बेंगलुरु और मुंबई की असली सड़कों पर ड्राइविंग का अभ्यास करें। पंद्रह रूट, स्थानीय ट्रैफ़िक और पाठों वाला मुफ़्त 3D ड्राइविंग सिम्युलेटर।',
        'ur': 'اپنے براؤزر میں حیدرآباد، بنگلورو اور ممبئی کی اصل سڑکوں پر ڈرائیونگ کی مشق کریں۔ پندرہ روٹس، مقامی ٹریفک اور اسباق والا مفت 3D ڈرائیونگ سمیولیٹر۔',
        'te': 'మీ బ్రౌజర్\u200cలోనే అసలు హైదరాబాద్, బెంగళూరు, ముంబై రోడ్లపై డ్రైవింగ్ సాధన చేయండి. పదిహేను రూట్లు, స్థానిక ట్రాఫిక్, పాఠాలతో ఉచిత 3D డ్రైవింగ్ సిమ్యులేటర్.',
        'kn': 'ನಿಮ್ಮ ಬ್ರೌಸರ್\u200cನಲ್ಲೇ ಹೈದರಾಬಾದ್, ಬೆಂಗಳೂರು ಮತ್ತು ಮುಂಬೈನ ನಿಜವಾದ ರಸ್ತೆಗಳಲ್ಲಿ ಡ್ರೈವಿಂಗ್ ಅಭ್ಯಾಸ ಮಾಡಿ. ಹದಿನೈದು ರೂಟ್\u200cಗಳು, ಸ್ಥಳೀಯ ಟ್ರಾಫಿಕ್ ಮತ್ತು ಪಾಠಗಳಿರುವ ಉಚಿತ 3D ಸಿಮ್ಯುಲೇಟರ್.',
        'mr': 'तुमच्या ब्राउझरमध्येच हैदराबाद, बेंगळुरू आणि मुंबईच्या खऱ्या रस्त्यांवर ड्रायव्हिंगचा सराव करा. पंधरा रूट्स, स्थानिक वाहतूक आणि धडे असलेला मोफत 3D ड्रायव्हिंग सिम्युलेटर.',
    },
    'routes': {
        'en': 'Fifteen driving routes to practise: Tank Bund, Charminar and HITEC City in Hyderabad; MG Road and the Hebbal flyover in Bengaluru; Marine Drive and the Sea Link in Mumbai.',
        'hi': 'अभ्यास के लिए पंद्रह ड्राइविंग रूट: हैदराबाद में टैंक बंड, चारमीनार और हाईटेक सिटी; बेंगलुरु में एमजी रोड और हेब्बाल फ़्लाईओवर; मुंबई में मरीन ड्राइव और सी लिंक।',
        'ur': 'مشق کے لیے پندرہ ڈرائیونگ روٹس: حیدرآباد میں ٹینک بنڈ، چارمینار اور ہائی ٹیک سٹی؛ بنگلورو میں ایم جی روڈ اور ہیبّال فلائی اوور؛ ممبئی میں میرین ڈرائیو اور سی لنک۔',
        'te': 'సాధన కోసం పదిహేను డ్రైవింగ్ రూట్లు: హైదరాబాద్\u200cలో ట్యాంక్ బండ్, చార్మినార్, హైటెక్ సిటీ; బెంగళూరులో ఎంజీ రోడ్, హెబ్బాళ్ ఫ్లైఓవర్; ముంబైలో మెరైన్ డ్రైవ్, సీ లింక్.',
        'kn': 'ಅಭ್ಯಾಸಕ್ಕೆ ಹದಿನೈದು ಡ್ರೈವಿಂಗ್ ರೂಟ್\u200cಗಳು: ಹೈದರಾಬಾದ್\u200cನಲ್ಲಿ ಟ್ಯಾಂಕ್ ಬಂಡ್, ಚಾರ್ಮಿನಾರ್, ಹೈಟೆಕ್ ಸಿಟಿ; ಬೆಂಗಳೂರಿನಲ್ಲಿ ಎಂ.ಜಿ. ರಸ್ತೆ ಮತ್ತು ಹೆಬ್ಬಾಳ ಮೇಲ್ಸೇತುವೆ; ಮುಂಬೈನಲ್ಲಿ ಮರೀನ್ ಡ್ರೈವ್ ಮತ್ತು ಸೀ ಲಿಂಕ್.',
        'mr': 'सरावासाठी पंधरा ड्रायव्हिंग रूट्स: हैदराबादमध्ये टँक बंड, चारमिनार आणि हायटेक सिटी; बेंगळुरूमध्ये एमजी रोड आणि हेब्बाळ उड्डाणपूल; मुंबईत मरीन ड्राइव्ह आणि सी लिंक.',
    },
    'features': {
        'en': 'Realistic car physics, local traffic with autos and bikes, Telugu, Kannada and Marathi signboards, a full dashboard and morning-to-night lighting. Free in your browser.',
        'hi': 'असली जैसी कार फ़िज़िक्स, ऑटो और बाइकों वाला स्थानीय ट्रैफ़िक, तेलुगु, कन्नड़ और मराठी बोर्ड, पूरा डैशबोर्ड और सुबह से रात तक की रोशनी। ब्राउज़र में मुफ़्त।',
        'ur': 'اصل جیسی کار فزکس، آٹو اور بائیکوں والا مقامی ٹریفک، تیلگو، کنڑ اور مراٹھی بورڈ، پورا ڈیش بورڈ اور صبح سے رات تک کی روشنی۔ براؤزر میں مفت۔',
        'te': 'నిజమైన కారు ఫిజిక్స్, ఆటోలు, బైకులతో స్థానిక ట్రాఫిక్, తెలుగు, కన్నడ, మరాఠీ బోర్డులు, పూర్తి డాష్\u200cబోర్డ్, ఉదయం నుండి రాత్రి వరకు వెలుతురు. బ్రౌజర్\u200cలో ఉచితం.',
        'kn': 'ನೈಜ ಕಾರ್ ಫಿಸಿಕ್ಸ್, ಆಟೋ ಮತ್ತು ಬೈಕ್\u200cಗಳಿರುವ ಸ್ಥಳೀಯ ಟ್ರಾಫಿಕ್, ತೆಲುಗು, ಕನ್ನಡ ಮತ್ತು ಮರಾಠಿ ಬೋರ್ಡ್\u200cಗಳು, ಪೂರ್ಣ ಡ್ಯಾಶ್\u200cಬೋರ್ಡ್, ಬೆಳಗಿನಿಂದ ರಾತ್ರಿವರೆಗಿನ ಬೆಳಕು. ಬ್ರೌಸರ್\u200cನಲ್ಲಿ ಉಚಿತ.',
        'mr': 'खऱ्यासारखी कार फिजिक्स, रिक्षा आणि बाइकसह स्थानिक वाहतूक, तेलुगू, कन्नड आणि मराठी पाट्या, पूर्ण डॅशबोर्ड आणि सकाळपासून रात्रीपर्यंतचा प्रकाश. ब्राउझरमध्ये मोफत.',
    },
    'about': {
        'en': 'How Sawari builds Hyderabad, Bengaluru and Mumbai from OpenStreetMap data, who it is for, and answers to common questions about this free driving practice simulator.',
        'hi': 'Sawari OpenStreetMap डेटा से हैदराबाद, बेंगलुरु और मुंबई कैसे बनाता है, यह किसके लिए है, और इस मुफ़्त ड्राइविंग अभ्यास सिम्युलेटर के बारे में आम सवालों के जवाब।',
        'ur': 'Sawari OpenStreetMap ڈیٹا سے حیدرآباد، بنگلورو اور ممبئی کیسے بناتا ہے، یہ کس کے لیے ہے، اور اس مفت ڈرائیونگ مشق سمیولیٹر کے بارے میں عام سوالات کے جواب۔',
        'te': 'Sawari OpenStreetMap డేటాతో హైదరాబాద్, బెంగళూరు, ముంబైను ఎలా నిర్మిస్తుంది, ఇది ఎవరి కోసం, ఈ ఉచిత డ్రైవింగ్ సాధన సిమ్యులేటర్ గురించి సాధారణ ప్రశ్నలకు సమాధానాలు.',
        'kn': 'Sawari OpenStreetMap ಡೇಟಾದಿಂದ ಹೈದರಾಬಾದ್, ಬೆಂಗಳೂರು ಮತ್ತು ಮುಂಬೈ ಅನ್ನು ಹೇಗೆ ನಿರ್ಮಿಸುತ್ತದೆ, ಇದು ಯಾರಿಗಾಗಿ, ಮತ್ತು ಈ ಉಚಿತ ಡ್ರೈವಿಂಗ್ ಅಭ್ಯಾಸ ಸಿಮ್ಯುಲೇಟರ್ ಕುರಿತ ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಗಳು.',
        'mr': 'Sawari OpenStreetMap डेटावरून हैदराबाद, बेंगळुरू आणि मुंबई कसे बनवते, हे कोणासाठी आहे आणि या मोफत ड्रायव्हिंग सराव सिम्युलेटरबद्दल नेहमीच्या प्रश्नांची उत्तरे.',
    },
}
OG_ALT = {
    'en': 'Sawari driving simulator: a car on real roads in Hyderabad, Bengaluru and Mumbai',
    'hi': 'Sawari ड्राइविंग सिम्युलेटर: हैदराबाद, बेंगलुरु और मुंबई की असली सड़कों पर एक कार',
    'ur': 'Sawari ڈرائیونگ سمیولیٹر: حیدرآباد، بنگلورو اور ممبئی کی اصل سڑکوں پر ایک کار',
    'te': 'Sawari డ్రైవింగ్ సిమ్యులేటర్: హైదరాబాద్, బెంగళూరు, ముంబై అసలు రోడ్లపై ఒక కారు',
    'kn': 'Sawari ಡ್ರೈವಿಂಗ್ ಸಿಮ್ಯುಲೇಟರ್: ಹೈದರಾಬಾದ್, ಬೆಂಗಳೂರು ಮತ್ತು ಮುಂಬೈನ ನಿಜವಾದ ರಸ್ತೆಗಳಲ್ಲಿ ಒಂದು ಕಾರು',
    'mr': 'Sawari ड्रायव्हिंग सिम्युलेटर: हैदराबाद, बेंगळुरू आणि मुंबईच्या खऱ्या रस्त्यांवर एक कार',
}


def path(lang, slug):
    """Site-relative path of a page, e.g. '/', '/routes.html', '/hi/', '/te/about.html'."""
    return '/' + ('' if lang == 'en' else f'{lang}/') + ('' if slug == 'index' else f'{slug}.html')


def url(lang, slug):
    return SITE_URL + path(lang, slug)


def esc(s):
    return html.escape(s, quote=True)


def head_block(slug, lang, extra_ld, preload=''):
    title, desc = TITLE[slug][lang], DESC[slug][lang]
    alts = '\n'.join(f'    <link rel="alternate" hreflang="{l}" href="{url(l, slug)}" />' for l in LANGS)
    og_alt = '\n'.join(f'    <meta property="og:locale:alternate" content="{LOCALE[l]}" />' for l in LANGS if l != lang)
    graph = [
        {'@type': 'Organization', '@id': SITE_URL + '/#org', 'name': 'Sawari', 'url': SITE_URL + '/', 'logo': SITE_URL + '/icons/icon-512.png', 'parentOrganization': {'@id': MAKER['@id']}},
        MAKER,
        {'@type': 'WebSite', '@id': SITE_URL + '/#website', 'name': 'Sawari', 'alternateName': 'Sawari · Drive Hyderabad, Bengaluru and Mumbai', 'url': SITE_URL + '/',
         'publisher': {'@id': SITE_URL + '/#org'}, 'inLanguage': LANGS},
        {'@type': 'WebPage', '@id': url(lang, slug) + '#page', 'url': url(lang, slug), 'name': title, 'description': desc, 'inLanguage': lang,
         'isPartOf': {'@id': SITE_URL + '/#website'}, 'primaryImageOfPage': SITE_URL + '/og-image.jpg'},
    ] + extra_ld
    ld = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, indent=1).replace('</', '<\\/')
    return f"""    <title>{esc(title)}</title>
    <meta name="description" content="{esc(desc)}" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <link rel="canonical" href="{url(lang, slug)}" />
{alts}
    <link rel="alternate" hreflang="x-default" href="{url('en', slug)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Sawari" />
    <meta property="og:title" content="{esc(title)}" />
    <meta property="og:description" content="{esc(desc)}" />
    <meta property="og:url" content="{url(lang, slug)}" />
    <meta property="og:image" content="{SITE_URL}/og-image.jpg" />
    <meta property="og:image:secure_url" content="{SITE_URL}/og-image.jpg" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="{esc(OG_ALT[lang])}" />
    <meta property="og:locale" content="{LOCALE[lang]}" />
{og_alt}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="{esc(title)}" />
    <meta name="twitter:description" content="{esc(desc)}" />
    <meta name="twitter:image" content="{SITE_URL}/og-image.jpg" />
    <meta name="twitter:image:alt" content="{esc(OG_ALT[lang])}" />
    <link rel="icon" href="/logo.svg" type="image/svg+xml" />
    <link rel="icon" href="/icons/favicon-32.png" sizes="32x32" type="image/png" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
{preload}    <script type="application/ld+json">
{ld}
    </script>
"""


def lang_menu(slug, lang):
    """The language dropdown: real links to each language version (crawlable)."""
    tick = '<svg class="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
    items = ''.join(
        f'<li><a href="{path(l, slug)}" hreflang="{l}" lang="{l}" data-lang="{l}"{" aria-current=\"true\"" if l == lang else ""}>'
        f'<span class="native" dir="{DIR[l]}">{NATIVE[l][0]}</span><span class="en-name">{NATIVE[l][1]}</span>{tick}</a></li>'
        for l in LANGS)
    globe = '<svg class="globe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>'
    chev = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
    return (f'<div class="lang"><button class="lang-btn" type="button" aria-expanded="false" aria-controls="lang-menu" aria-label="Language / भाषा / زبان / భాష / ಭಾಷೆ / भाषा">'
            f'{globe}<span class="lang-current">{NATIVE[lang][0]}</span>{chev}</button>'
            f'<ul class="lang-menu" id="lang-menu" hidden>{items}</ul></div>')


def localize(page_html, slug, lang, T, idx):
    """English page -> the same page in `lang`, using the phrase dictionary T."""
    out = page_html
    if lang != 'en':
        out = out.replace('<span data-year>2026</span>', '<span data-year=""></span>')
        for key in sorted(T, key=len, reverse=True):
            val = T[key]
            if not val:
                continue
            tr = val[idx]
            out = out.replace(f'>{key}<', f'>{tr}<')
            for attr in ('alt', 'aria-label', 'title', 'data-label-dark', 'data-label-light', 'data-copied', 'data-ig'):
                # an apostrophe is written as itself in an attribute, so try the raw key too
                for k in {esc(key), key.replace('"', '&quot;')}:
                    out = out.replace(f'{attr}="{k}"', f'{attr}="{esc(tr)}"')
        out = out.replace('<span data-year=""></span>', '<span data-year>2026</span>')
    out = out.replace('<html lang="en">', f'<html lang="{lang}" dir="{DIR[lang]}">')
    out = out.replace('<!--LANG-MENU-->', lang_menu(slug, lang))
    return out


def untranslated(page_html, T):
    """English phrases still present in a translated page (for the build check)."""
    return [k for k, v in T.items() if v and len(k) > 2 and f'>{k}<' in page_html]


def sitemap(extra=()):
    """extra: (absolute url, lastmod, changefreq, priority) rows for English-only pages (the blog)."""
    today = date.today().isoformat()
    rows = []
    for slug in SLUGS:
        alts = ''.join(f'\n    <xhtml:link rel="alternate" hreflang="{l}" href="{url(l, slug)}" />' for l in LANGS)
        alts += f'\n    <xhtml:link rel="alternate" hreflang="x-default" href="{url("en", slug)}" />'
        for lang in LANGS:
            rows.append(f'  <url>\n    <loc>{url(lang, slug)}</loc>\n    <lastmod>{today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>{"1.0" if slug == "index" else "0.8"}</priority>{alts}\n  </url>')
    for loc, lastmod, freq, prio in extra:
        rows.append(f'  <url>\n    <loc>{loc}</loc>\n    <lastmod>{lastmod}</lastmod>\n    <changefreq>{freq}</changefreq>\n    <priority>{prio}</priority>\n  </url>')
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
            + '\n'.join(rows) + '\n</urlset>\n')


def robots():
    return f'User-agent: *\nAllow: /\nDisallow: /404.html\n\nSitemap: {SITE_URL}/sitemap.xml\n'


def manifest():
    return json.dumps({
        'name': 'Sawari · Drive Hyderabad, Bengaluru and Mumbai', 'short_name': 'Sawari',
        'description': DESC['index']['en'], 'lang': 'en', 'start_url': '/', 'display': 'standalone',
        'background_color': '#0b1117', 'theme_color': '#0b1117',
        'icons': [
            {'src': '/icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
            {'src': '/icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': '/icons/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
        ],
    }, ensure_ascii=False, indent=2)


def img_tag(name, alt, sizes='(max-width: 880px) 100vw, 50vw', eager=False, cls=''):
    """Responsive WebP screenshot (800 and 1600 px wide)."""
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    c = f' class="{cls}"' if cls else ''
    return (f'<img{c} src="/img/{name}.webp" srcset="/img/{name}-800.webp 800w, /img/{name}.webp 1600w" sizes="{sizes}" '
            f'alt="{alt}" width="1600" height="900" {load} decoding="async" />')


# ---------- share templates (footer "Share Sawari" block) ----------
# {url} is replaced with the page address. X counts Indic and Urdu letters double,
# so those posts stay short. Facebook takes no text: it shows the page's Open Graph card.
SHARE = {
    'en': {
        'linkedin': "I've been trying Sawari, a free 3D driving simulator built on real Hyderabad, Bengaluru and Mumbai roads: Tank Bund, the Charminar, MG Road, the Hebbal flyover and Marine Drive, with left-hand traffic, signals and a debrief after every drive. A handy way for new drivers to practise before getting on the road.\n\n{url}\n\n#Hyderabad #Bengaluru #Mumbai #DrivingPractice #RoadSafety",
        'whatsapp': 'Try Sawari: practise driving on real Hyderabad, Bengaluru and Mumbai roads, free in your browser. Tank Bund, Charminar, MG Road, Marine Drive and proper local traffic!\n{url}',
        'x': 'Practise driving on real Hyderabad, Bengaluru and Mumbai roads, free in your browser 🚗 Tank Bund, MG Road, Marine Drive. #DrivingPractice',
        'instagram': 'Practising on real city roads 🚗✨ Tank Bund at sunset, the Charminar roundabout, MG Road, the Hebbal flyover and Marine Drive, all in a free browser driving simulator.\n\nTry Sawari: {url}\n\n#Sawari #Hyderabad #Bengaluru #Mumbai #DrivingPractice #RoadSafety',
    },
    'hi': {
        'linkedin': 'Sawari देखिए: हैदराबाद, बेंगलुरु और मुंबई की असली सड़कों पर बना मुफ़्त 3D ड्राइविंग सिम्युलेटर। टैंक बंड, चारमीनार, एमजी रोड, हेब्बाल फ़्लाईओवर और मरीन ड्राइव, बाईं ओर चलने वाला ट्रैफ़िक, सिग्नल और हर ड्राइव के बाद समीक्षा। नए ड्राइवरों के लिए अभ्यास का आसान तरीका।\n\n{url}\n\n#Hyderabad #Bengaluru #Mumbai #DrivingPractice #RoadSafety',
        'whatsapp': 'Sawari आज़माइए: हैदराबाद, बेंगलुरु और मुंबई की असली सड़कों पर ड्राइविंग का अभ्यास, ब्राउज़र में मुफ़्त। टैंक बंड, चारमीनार, एमजी रोड, मरीन ड्राइव!\n{url}',
        'x': 'हैदराबाद, बेंगलुरु और मुंबई की असली सड़कों पर ड्राइविंग का अभ्यास, मुफ़्त 🚗 #DrivingPractice',
        'instagram': 'असली सड़कों पर ड्राइविंग का अभ्यास 🚗✨ टैंक बंड, चारमीनार, एमजी रोड, हेब्बाल फ़्लाईओवर और मरीन ड्राइव, सब एक मुफ़्त ब्राउज़र सिम्युलेटर में।\n\nSawari आज़माइए: {url}\n\n#Sawari #Hyderabad #Bengaluru #Mumbai #DrivingPractice',
    },
    'ur': {
        'linkedin': 'Sawari دیکھیے: حیدرآباد، بنگلورو اور ممبئی کی اصل سڑکوں پر بنا مفت 3D ڈرائیونگ سمیولیٹر۔ ٹینک بنڈ، چارمینار، ایم جی روڈ، ہیبّال فلائی اوور اور میرین ڈرائیو، بائیں طرف کا ٹریفک، سگنل اور ہر ڈرائیو کے بعد جائزہ۔\n\n{url}\n\n#Hyderabad #Bengaluru #Mumbai #DrivingPractice #RoadSafety',
        'whatsapp': 'Sawari آزمائیے: حیدرآباد، بنگلورو اور ممبئی کی اصل سڑکوں پر ڈرائیونگ کی مشق، براؤزر میں مفت۔ ٹینک بنڈ، چارمینار، ایم جی روڈ، میرین ڈرائیو!\n{url}',
        'x': 'حیدرآباد، بنگلورو اور ممبئی کی اصل سڑکوں پر ڈرائیونگ کی مشق، مفت 🚗 #DrivingPractice',
        'instagram': 'اصل سڑکوں پر ڈرائیونگ کی مشق 🚗✨ ٹینک بنڈ، چارمینار، ایم جی روڈ، ہیبّال فلائی اوور اور میرین ڈرائیو، سب ایک مفت براؤزر سمیولیٹر میں۔\n\nSawari آزمائیے: {url}\n\n#Sawari #Hyderabad #Bengaluru #Mumbai #DrivingPractice',
    },
    'te': {
        'linkedin': 'Sawari చూడండి: అసలు హైదరాబాద్, బెంగళూరు, ముంబై రోడ్లపై నిర్మించిన ఉచిత 3D డ్రైవింగ్ సిమ్యులేటర్. ట్యాంక్ బండ్, చార్మినార్, ఎంజీ రోడ్, హెబ్బాళ్ ఫ్లైఓవర్, మెరైన్ డ్రైవ్, ఎడమవైపు ట్రాఫిక్, సిగ్నళ్లు, ప్రతి డ్రైవ్ తర్వాత సమీక్ష.\n\n{url}\n\n#Hyderabad #Bengaluru #Mumbai #DrivingPractice #RoadSafety',
        'whatsapp': 'Sawari ప్రయత్నించండి: అసలు హైదరాబాద్, బెంగళూరు, ముంబై రోడ్లపై డ్రైవింగ్ సాధన, బ్రౌజర్\u200cలో ఉచితం. ట్యాంక్ బండ్, చార్మినార్, ఎంజీ రోడ్, మెరైన్ డ్రైవ్!\n{url}',
        'x': 'అసలు హైదరాబాద్, బెంగళూరు, ముంబై రోడ్లపై డ్రైవింగ్ సాధన, ఉచితం 🚗 #DrivingPractice',
        'instagram': 'అసలు రోడ్లపై డ్రైవింగ్ సాధన 🚗✨ ట్యాంక్ బండ్, చార్మినార్, ఎంజీ రోడ్, హెబ్బాళ్ ఫ్లైఓవర్, మెరైన్ డ్రైవ్, అన్నీ ఉచిత బ్రౌజర్ సిమ్యులేటర్\u200cలో.\n\nSawari ప్రయత్నించండి: {url}\n\n#Sawari #Hyderabad #Bengaluru #Mumbai #DrivingPractice',
    },
    'kn': {
        'linkedin': 'Sawari ನೋಡಿ: ಹೈದರಾಬಾದ್, ಬೆಂಗಳೂರು ಮತ್ತು ಮುಂಬೈನ ನಿಜವಾದ ರಸ್ತೆಗಳ ಮೇಲೆ ನಿರ್ಮಿಸಿದ ಉಚಿತ 3D ಡ್ರೈವಿಂಗ್ ಸಿಮ್ಯುಲೇಟರ್. ಟ್ಯಾಂಕ್ ಬಂಡ್, ಚಾರ್ಮಿನಾರ್, ಎಂ.ಜಿ. ರಸ್ತೆ, ಹೆಬ್ಬಾಳ ಮೇಲ್ಸೇತುವೆ ಮತ್ತು ಮರೀನ್ ಡ್ರೈವ್, ಎಡಬದಿಯ ಟ್ರಾಫಿಕ್, ಸಿಗ್ನಲ್\u200cಗಳು ಮತ್ತು ಪ್ರತಿ ಡ್ರೈವ್ ನಂತರ ವಿಮರ್ಶೆ.\n\n{url}\n\n#Bengaluru #Hyderabad #Mumbai #DrivingPractice #RoadSafety',
        'whatsapp': 'Sawari ಪ್ರಯತ್ನಿಸಿ: ಹೈದರಾಬಾದ್, ಬೆಂಗಳೂರು ಮತ್ತು ಮುಂಬೈನ ನಿಜವಾದ ರಸ್ತೆಗಳಲ್ಲಿ ಡ್ರೈವಿಂಗ್ ಅಭ್ಯಾಸ, ಬ್ರೌಸರ್\u200cನಲ್ಲಿ ಉಚಿತ. ವಿಧಾನ ಸೌಧ, ಎಂ.ಜಿ. ರಸ್ತೆ, ಹೆಬ್ಬಾಳ ಮೇಲ್ಸೇತುವೆ, ಮರೀನ್ ಡ್ರೈವ್!\n{url}',
        'x': 'ಬೆಂಗಳೂರು, ಹೈದರಾಬಾದ್ ಮತ್ತು ಮುಂಬೈ ರಸ್ತೆಗಳಲ್ಲಿ ಡ್ರೈವಿಂಗ್ ಅಭ್ಯಾಸ, ಉಚಿತ 🚗 #DrivingPractice',
        'instagram': 'ನಿಜವಾದ ರಸ್ತೆಗಳಲ್ಲಿ ಡ್ರೈವಿಂಗ್ ಅಭ್ಯಾಸ 🚗✨ ವಿಧಾನ ಸೌಧ, ಎಂ.ಜಿ. ರಸ್ತೆ, ಹೆಬ್ಬಾಳ ಮೇಲ್ಸೇತುವೆ, ಚಾರ್ಮಿನಾರ್ ಮತ್ತು ಮರೀನ್ ಡ್ರೈವ್, ಎಲ್ಲವೂ ಉಚಿತ ಬ್ರೌಸರ್ ಸಿಮ್ಯುಲೇಟರ್\u200cನಲ್ಲಿ.\n\nSawari ಪ್ರಯತ್ನಿಸಿ: {url}\n\n#Sawari #Bengaluru #Hyderabad #Mumbai #DrivingPractice',
    },
    'mr': {
        'linkedin': 'Sawari पाहा: हैदराबाद, बेंगळुरू आणि मुंबईच्या खऱ्या रस्त्यांवर बनवलेला मोफत 3D ड्रायव्हिंग सिम्युलेटर. टँक बंड, चारमिनार, एमजी रोड, हेब्बाळ उड्डाणपूल आणि मरीन ड्राइव्ह, डावीकडची वाहतूक, सिग्नल आणि प्रत्येक ड्राइव्हनंतर आढावा. नवीन ड्रायव्हर्ससाठी सरावाचा सोपा मार्ग.\n\n{url}\n\n#Hyderabad #Bengaluru #Mumbai #DrivingPractice #RoadSafety',
        'whatsapp': 'Sawari वापरून पाहा: हैदराबाद, बेंगळुरू आणि मुंबईच्या खऱ्या रस्त्यांवर ड्रायव्हिंगचा सराव, ब्राउझरमध्ये मोफत. टँक बंड, चारमिनार, एमजी रोड, मरीन ड्राइव्ह!\n{url}',
        'x': 'हैदराबाद, बेंगळुरू आणि मुंबईच्या खऱ्या रस्त्यांवर ड्रायव्हिंगचा सराव, मोफत 🚗 #DrivingPractice',
        'instagram': 'खऱ्या रस्त्यांवर ड्रायव्हिंगचा सराव 🚗✨ टँक बंड, चारमिनार, एमजी रोड, हेब्बाळ उड्डाणपूल आणि मरीन ड्राइव्ह, सगळं एका मोफत ब्राउझर सिम्युलेटरमध्ये.\n\nSawari वापरून पाहा: {url}\n\n#Sawari #Hyderabad #Bengaluru #Mumbai #DrivingPractice',
    },
}


def share_fill(page_html, lang, slug, page_url=None):
    """Fills the footer share links and caption data for one page and language
    (page_url overrides the address, for pages outside SLUGS such as blog posts)."""
    from urllib.parse import quote
    u = page_url or url(lang, slug)
    t = {k: v.replace('{url}', u) for k, v in SHARE[lang].items()}
    hrefs = {
        '__SHARE_LINKEDIN__': 'https://www.linkedin.com/feed/?shareActive=true&text=' + quote(t['linkedin']),
        '__SHARE_WHATSAPP__': 'https://wa.me/?text=' + quote(t['whatsapp']),
        '__SHARE_X__': 'https://x.com/intent/post?text=' + quote(t['x']) + '&url=' + quote(u),
        '__SHARE_FACEBOOK__': 'https://www.facebook.com/sharer/sharer.php?u=' + quote(u),
    }
    for k, v in hrefs.items():
        page_html = page_html.replace(k, esc(v))
    data = json.dumps(SHARE[lang], ensure_ascii=False).replace('</', '<\\/')
    return page_html.replace('<!--SHARE-DATA-->', f'<script type="application/json" id="share-data">{data}</script>')
