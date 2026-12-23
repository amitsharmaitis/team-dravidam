export interface MenuItem {
  id: string;
  name: string;
  price: number;
  /** Optional display label for non-numeric pricing (e.g., "MRP") */
  priceLabel?: string;
  categoryId: string;
  /** Optional grouping label (e.g., "Dravidam Special Dosa" for its 3 varieties) */
  group?: string;
}

export interface MenuCategory {
  id: string;
  title: string;
  accent?: 'default' | 'healthy';
  items: MenuItem[];
}

export const MENU_IMAGE_PATH = '/assets/aistudio/20261223_135356_acfdcccd.jpg';
export const GST_RATE = 0.05;

export const MENU_CATEGORIES: MenuCategory[] = [
  {
    id: 'dosas',
    title: 'DOSAS',
    accent: 'default',
    items: [
      { id: 'plain-dosa', name: 'Plain Dosa', price: 175, categoryId: 'dosas' },
      { id: 'ghee-plain-dosa', name: 'Ghee Plain Dosa', price: 215, categoryId: 'dosas' },
      { id: 'masala-dosa', name: 'Masala Dosa', price: 195, categoryId: 'dosas' },
      { id: 'ghee-masala-dosa', name: 'Ghee Masala Dosa', price: 215, categoryId: 'dosas' },
      { id: 'ghee-pudi-plain-dosa', name: 'Ghee Pudi Plain Dosa', price: 215, categoryId: 'dosas' },
      { id: 'ghee-pudi-masala-dosa', name: 'Ghee Pudi Masala Dosa', price: 235, categoryId: 'dosas' },
      { id: 'butter-roast-plain-dosa', name: 'Butter Roast Plain Dosa', price: 215, categoryId: 'dosas' },
      { id: 'butter-roast-masala-dosa', name: 'Butter Roast Masala Dosa', price: 240, categoryId: 'dosas' },
      { id: 'open-benne-masala-dosa', name: 'Open Benne Masala Dosa', price: 220, categoryId: 'dosas' },
      { id: 'mysore-masala-dosa', name: 'Mysore Masala Dosa', price: 265, categoryId: 'dosas' },
      { id: 'rava-onion-plain-dosa', name: 'Rava Onion Plain Dosa', price: 235, categoryId: 'dosas' },
      { id: 'rava-onion-masala-dosa', name: 'Rava Onion Masala Dosa', price: 250, categoryId: 'dosas' },
      { id: 'rava-paneer-dosa', name: 'Rava Paneer Dosa', price: 265, categoryId: 'dosas' },
      { id: 'cheese-garlic-masala-dosa', name: 'Cheese Garlic Masala Dosa', price: 265, categoryId: 'dosas' },
      { id: 'paneer-dosa', name: 'Paneer Dosa', price: 265, categoryId: 'dosas' },
      {
        id: 'garlic-masala-roast-dosa',
        name: 'Garlic Masala Roast Dosa',
        price: 265,
        categoryId: 'dosas',
        group: 'Dravidam Special Dosa',
      },
      {
        id: 'pudina-masala-dosa',
        name: 'Pudina Roast Masala Dosa',
        price: 265,
        categoryId: 'dosas',
        group: 'Dravidam Special Dosa',
      },
      {
        id: 'thecha-masala-dosa',
        name: 'Thecha Masala Dosa',
        price: 265,
        categoryId: 'dosas',
        group: 'Dravidam Special Dosa',
      },
    ],
  },
  {
    id: 'healthy-menu',
    title: 'HEALTHY MENU',
    accent: 'healthy',
    items: [
      { id: 'smashed-avocado-dosa', name: 'Smashed Avocado Dosa w/ Mango/Pineapple Salsa', price: 225, categoryId: 'healthy-menu' },
      { id: 'paneer-stuffed-lentil-dosa', name: 'Paneer Stuffed Lentil Dosa', price: 225, categoryId: 'healthy-menu' },
      { id: 'steamed-idli-neer-chutney', name: 'Steamed Idli w/ Neer Chutney', price: 110, categoryId: 'healthy-menu' },
    ],
  },
  {
    id: 'vada-bonda',
    title: 'VADA/BONDA',
    accent: 'default',
    items: [
      { id: 'dahi-vada-1pc', name: 'Dahi Vada (1pc)', price: 110, categoryId: 'vada-bonda' },
      { id: 'dal-masala-vada-2pc', name: 'Dal Masala Vada (2pc)', price: 110, categoryId: 'vada-bonda' },
      { id: 'vada-sambhar-dip-2pc', name: 'Vada Sambhar Dip (2pc)', price: 135, categoryId: 'vada-bonda' },
      { id: 'sabudana-vada-2pc', name: 'Sabudana Vada (2pc)', price: 135, categoryId: 'vada-bonda' },
      { id: 'aloo-bonda-3pc', name: 'Aloo Bonda (3pc)', price: 150, categoryId: 'vada-bonda' },
      { id: 'mirchi-bhajji-2pc', name: 'Mirchi Bhajji (2pc)', price: 110, categoryId: 'vada-bonda' },
    ],
  },
  {
    id: 'rice',
    title: 'RICE',
    accent: 'default',
    items: [
      { id: 'lemon-rice', name: 'Lemon Rice', price: 135, categoryId: 'rice' },
      { id: 'curd-rice', name: 'Curd Rice', price: 110, categoryId: 'rice' },
      { id: 'puliyogre-tamarind-rice', name: 'Puliyogare (Tamarind) Rice', price: 135, categoryId: 'rice' },
      { id: 'andhra-mango-masala-rice', name: 'Andhra Mango Masala Rice', price: 135, categoryId: 'rice' },
      { id: 'rasam-rice', name: 'Rasam Rice w/ Rice, Papad & Pickle', price: 135, categoryId: 'rice' },
    ],
  },
  {
    id: 'others',
    title: 'OTHERS',
    accent: 'default',
    items: [
      { id: 'rasam-shot', name: 'Rasam (120ml)', price: 75, categoryId: 'others' },
      { id: 'khara-bhath-upma', name: 'Khara Bhath (Upma)', price: 110, categoryId: 'others' },
      { id: 'mangalore-bun-2pc', name: 'Mangalore Bun (2pc)', price: 135, categoryId: 'others' },
      { id: 'onion-uthappam-2pc', name: 'Onion Uttapam (2pc)', price: 195, categoryId: 'others' },
      { id: 'onion-tomato-uttapam-2pc', name: 'Onion Tomato Uttapam (2pc)', price: 195, categoryId: 'others' },
      { id: 'mix-veg-uthappam-2pc', name: 'Mix Veg Uttapam (2pc)', price: 195, categoryId: 'others' },
      { id: 'ghee-podi-masala-uttapam', name: 'Ghee Podi Masala Uttapam', price: 220, categoryId: 'others' },
      { id: 'beetroot-uttapam', name: 'Beetroot Uttapam', price: 220, categoryId: 'others' },
      { id: 'ghee-paddu-appe-6pc', name: 'Ghee Paddu/Appe (6pc)', price: 200, categoryId: 'others' },
      { id: 'dahi-puri-4pc', name: 'Dahi puri (4pc)', price: 100, categoryId: 'others' },
      {
        id: 'kerala-parotta-paneer-ghee-roast',
        name: 'Kerala Parotta w/ Paneer Ghee Roast',
        price: 265,
        categoryId: 'others',
        group: 'Kerala Parotta',
      },
      {
        id: 'kerala-parotta-guntur-mushroom-masala',
        name: 'Kerala Parotta w/ Guntur Mushroom Masala',
        price: 265,
        categoryId: 'others',
        group: 'Kerala Parotta',
      },
      {
        id: 'kerala-parotta-mushroom-pepper-fry',
        name: 'Kerala Parotta w/ Andhra Pepper Fry (Paneer/Mushroom)',
        price: 265,
        categoryId: 'others',
        group: 'Kerala Parotta',
      },
    ],
  },
  {
    id: 'idli',
    title: 'IDLI',
    accent: 'default',
    items: [
      { id: 'thatte-idli-plain', name: 'Thatte Idli (Plain)', price: 100, categoryId: 'idli' },
      { id: 'ghee-thatte-idli', name: 'Ghee Thatte Idli', price: 110, categoryId: 'idli' },
      { id: 'ghee-pudi-thatte-idli', name: 'Ghee Pudi Thatte Idli', price: 135, categoryId: 'idli' },
      { id: 'button-idli-10pc-sambhar-dip', name: 'Button Idli (10pc) Sambhar Dip', price: 135, categoryId: 'idli' },
      { id: 'rice-idli-2pc', name: 'Rice Idli (2pc) Sambhar Dip', price: 125, categoryId: 'idli' },
      { id: 'rava-idli-2pc', name: 'Rava Idli (2pc)', price: 125, categoryId: 'idli' },
      { id: 'rasam-idli', name: 'Rasam Idli', price: 135, categoryId: 'idli' },
      { id: 'lemon-idli-fry-10pc', name: 'Lemon Idli Fry (10pc)', price: 135, categoryId: 'idli' },
      { id: 'pudi-idli-fry-10pc', name: 'Pudi Idli Fry (10pc)', price: 135, categoryId: 'idli' },
      { id: 'kanchipuram-idli-2pc', name: 'Kanchipuram Idli (2pc)', price: 135, categoryId: 'idli' },
    ],
  },
  {
    id: 'sweet',
    title: 'SWEET',
    accent: 'default',
    items: [
      { id: 'kesari-bhath', name: 'Kesari Bhath', price: 135, categoryId: 'sweet' },
      { id: 'mysore-shree', name: 'Mysore Pak (2pc)', price: 120, categoryId: 'sweet' },
      { id: 'filter-coffee-ice-cream', name: 'Filter Coffee Ice Cream', price: 120, categoryId: 'sweet' },
      { id: 'coconut-pudding', name: 'Coconut Pudding', price: 120, categoryId: 'sweet' },
      { id: 'bun-maska', name: 'Bun Maska', price: 90, categoryId: 'sweet' },
    ],
  },
  {
    id: 'filter-coffee',
    title: 'FILTER COFFEE',
    accent: 'default',
    items: [
      { id: 'black-filtered-coffee', name: 'Black Filtered Coffee', price: 80, categoryId: 'filter-coffee' },
      { id: 'filter-coffee-sugar', name: 'Filter Coffee (Sugar)', price: 100, categoryId: 'filter-coffee' },
      { id: 'filter-coffee-jaggery', name: 'Filter Coffee (Jaggery)', price: 110, categoryId: 'filter-coffee' },
      { id: 'filter-coffee-sugarfree', name: 'Filter Coffee (Sugar Free)', price: 110, categoryId: 'filter-coffee' },
      { id: 'filtered-cold-coffee', name: 'Filtered Cold Coffee', price: 135, categoryId: 'filter-coffee' },
    ],
  },
  {
    id: 'beverages',
    title: 'BEVERAGES',
    accent: 'default',
    items: [
      { id: 'watermelon-juice', name: 'Watermelon/Pineapple Juice (Seasonal)', price: 125, categoryId: 'beverages' },
      { id: 'badam-milk', name: 'Badam Milk', price: 125, categoryId: 'beverages' },
      { id: 'buttermilk', name: 'Buttermilk', price: 110, categoryId: 'beverages' },
      { id: 'tamarind-shikanji', name: 'Tamarind Shikanji', price: 135, categoryId: 'beverages' },
      { id: 'jamun-kala-khattan', name: 'Jamun Kala Khatta', price: 135, categoryId: 'beverages' },
      { id: 'pineapple-chilli-soda', name: 'Pineapple Chilli Soda', price: 135, categoryId: 'beverages' },
      { id: 'mango-mint-soda', name: 'Mango Mint Soda', price: 135, categoryId: 'beverages' },
      { id: 'kokum-cumin-soda', name: 'Kokum Cumin Soda', price: 135, categoryId: 'beverages' },
      { id: 'lemon-water-soda', name: 'Lemon Water/Soda', price: 110, categoryId: 'beverages' },
      { id: 'coca-cola-can', name: 'Coca Cola (Can)', price: 0, priceLabel: 'MRP', categoryId: 'beverages' },
      { id: 'diet-coke-can', name: 'Diet Coke (Can)', price: 0, priceLabel: 'MRP', categoryId: 'beverages' },
      { id: 'mineral-water', name: 'Mineral Water', price: 0, priceLabel: 'MRP', categoryId: 'beverages' },
    ],
  },
];

export const ALL_MENU_ITEMS: MenuItem[] = MENU_CATEGORIES.flatMap((cat) => cat.items);
