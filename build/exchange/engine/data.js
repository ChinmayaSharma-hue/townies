// Shared facts. Prices in cents. share = part of spending at a typical income. floor = cents per person per month that comes first.
// mat = materials per unit at quality 5, hrs = work hours per unit at quality 5, life = months before people buy again (0 = constantly).
// lux = how the share moves with income (Engel): below 0 shrinks as people get richer, above 0 grows.
const C = (name, base, share, floor, lux, imp, kinds, mat = .42, lab = .28) => ({ name, base, share, floor, lux, imp, kinds, mat: Math.round(base * mat), hrs: +(base * lab / 1625).toFixed(4) });
export const CATS = {
  food: C('Groceries', 2400, .15, 9000, -.45, 1, ['vegetable box', 'bread', 'pickles', 'noodles', 'cheese', 'breakfast cereal'], .55, .17),
  cafe: C('Food and drink out', 650, .07, 0, .25, .25, ['tea blend', 'coffee', 'lunch plate', 'soup', 'late supper'], .3, .4),
  clothes: C('Clothes', 3800, .05, 1500, .1, 1, ['scarf', 'raincoat', 'pyjamas', 'boots', 'festival wear', 'socks']),
  home: C('Things for the home', 5200, .06, 800, .15, 1, ['lamp', 'teapot', 'blanket', 'shelf', 'clock', 'plant pot']),
  care: C('Health and beauty', 1600, .04, 1200, 0, 1, ['soap', 'hair oil', 'balm', 'perfume', 'sleep tonic']),
  play: C('Toys and games', 2800, .04, 0, .2, 1, ['board game', 'kite', 'puzzle', 'cat toy', 'football', 'model train']),
  gadget: C('Gadgets', 16000, .05, 0, .35, 1, ['radio', 'camera', 'headphones', 'kettle', 'robot', 'bicycle light'], .5, .2),
  books: C('Books and shows', 1400, .03, 0, .25, .8, ['novel', 'poster', 'magazine', 'record', 'play ticket'], .25, .42),
  treats: C('Treats and gifts', 900, .04, 0, .15, .7, ['cake', 'sweets', 'flowers', 'candle', 'ice cream'], .32, .36),
};
export const CK = Object.keys(CATS);
// Not sold by players. share of spending; paid to: the railway, the power works, and firms far away (phones, insurance and so on).
export const BILLS = { travel: { share: .08, to: 'rail', lux: .1 }, power: { share: .06, to: 'power', lux: -.3 }, faraway: { share: .07, to: 'w:away', lux: .2 } };
// What quality does to cost. Quality runs 1 to 10; good things get expensive quickly.
export const matQ = q => .5 + .05 * q + .01 * q * q;
export const hrsQ = q => .7 + .06 * q;
export const HOURS = 160;                 // paid hours in a month
export const WAGE = 260000;               // typical monthly wage at skill 1
export const STYLE = [['classic', 'modern'], ['plain', 'fancy'], ['serious', 'playful']];
// Neighbours. size = households. good/bad = what they make well or poorly. like = taste centre on the three style lines.
export const NEIGH = {
  oldquay: { name: 'Oldquay', what: 'a busy port', size: 9000, km: 40, good: ['gadget', 'clothes'], bad: ['food'], like: [.4, .2, -.1], rich: 1.15 },
  sootley: { name: 'Sootley', what: 'a factory town', size: 5000, km: 25, good: ['home', 'play'], bad: ['treats', 'books'], like: [-.1, -.5, .1], rich: .9 },
  marrowfield: { name: 'Marrowfield', what: 'farms as far as you can see', size: 3000, km: 15, good: ['food', 'treats'], bad: ['gadget', 'clothes'], like: [-.5, .1, .4], rich: .95 },
};
export const SURNAMES = 'Abara Adeyemi Ainsworth Alder Almeida Amin Anand Ashworth Bancroft Banerjee Barrow Begum Bell Bianchi Birch Blythe Bose Brandt Briggs Calder Castellan Chaudhry Chen Cho Clarke Costa Cotter Crane Cruz Dale Dasgupta Delacroix Desai Diallo Dimitrov Doyle Drummond Dube Ekwueme Ellery Evans Farah Fairweather Fernandes Finch Flores Fong Fraser Frost Gallo Ganesan Garrick Ghosh Gill Gomes Grady Greer Gupta Haddad Hale Halim Hargreave Hassan Hawthorn Herrera Ho Hobbs Holt Hussain Ibarra Idris Ito Iyer Jansen Jha Joshi Kapoor Kaur Keane Khan Kimura Koh Kovac Kumar Lam Lark Leclerc Lim Lindqvist Lopez Lowe Maalouf Mackay Mahajan Malik Marlow Mbeki Mehta Menon Mercer Mishra Moreau Murthy Nair Nakamura Ndlovu Nguyen Novak Oakes Obi Okafor Oliveira Osei Padmanabhan Park Patel Pereira Petrov Pillai Plum Pryce Quill Rahman Rao Reddy Reyes Rook Rossi Roy Sabri Saito Santos Sen Sethi Shah Sharma Silva Singh Sorrel Sparrow Subramanian Tan Tanaka Thakur Thorne Tran Udo Usman Varga Varma Venkat Vickers Wadia Walcott Wang Webb Weir Whitlock Winter Wong Wren Yadav Yilmaz Yoon Zaman Zhou'.split(' ');
export const NAMES = 'Aarav Abel Ada Adaeze Aditi Agnes Ahmed Aisha Akira Alma Amara Amir Ana Anders Anika Arjun Arlo Asha Astrid Ayesha Bela Ben Bianca Bruno Camila Cara Carlos Cecil Chidi Clara Cora Dalia Daniel Dara Deepa Dev Diego Dina Edith Eko Elena Elif Emeka Enzo Esme Farid Fatima Felix Femi Flora Freya Gita George Goran Grace Hana Hari Hassan Hazel Hugo Ida Ike Imran Ines Ingrid Iris Ishaan Ivan Ivy Jamal Jaya Jin Joan Jonah Juno Kabir Kai Kamala Karan Kavya Kemi Kenji Kiran Laila Lakshmi Lars Leela Lena Leo Lila Lin Lucia Luca Lulu Mabel Malik Mani Mara Marcus Maya Meera Mei Mina Mohan Nadia Naveen Neha Nia Niko Nina Noor Olga Omar Otis Padma Pearl Petra Pia Pooja Priya Rafael Rani Ravi Rosa Ruth Sadia Sami Sana Sara Sita Sol Sunil Suki Tara Tariq Theo Tomas Uma Usha Vera Vikram Viola Wen Willa Yara Yasmin Yusuf Zainab Zara Zoe'.split(' ');
