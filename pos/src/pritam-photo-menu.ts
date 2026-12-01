import { generateNameCode } from "./menu-name-code";
import { parseRestaurantSnapshot } from "./day-end";
const items = [
  {
    "name": "Paneer Tikka Dry",
    "category": "Tandoori Starters",
    "price": 30800
  },
  {
    "name": "Paneer Pahadi Tikka",
    "category": "Tandoori Starters",
    "price": 34100
  },
  {
    "name": "Tandoori Aloo",
    "category": "Tandoori Starters",
    "price": 25000
  },
  {
    "name": "Tandoori Gobi",
    "category": "Tandoori Starters",
    "price": 25000
  },
  {
    "name": "Tandoori Mushroom",
    "category": "Tandoori Starters",
    "price": 26400
  },
  {
    "name": "Tandoori Babycorn",
    "category": "Tandoori Starters",
    "price": 28600
  },
  {
    "name": "Hara Bara Kebab",
    "category": "Indian Starters",
    "price": 30800
  },
  {
    "name": "Paneer Kurkure",
    "category": "Indian Starters",
    "price": 33000
  },
  {
    "name": "Pritam Paneer Special",
    "category": "Paneer Ka Kamal",
    "price": 35000
  },
  {
    "name": "Methi Paneer",
    "category": "Paneer Ka Kamal",
    "price": 26000
  },
  {
    "name": "Paneer Mutter",
    "category": "Paneer Ka Kamal",
    "price": 29700
  },
  {
    "name": "Paneer Butter Masala",
    "category": "Paneer Ka Kamal",
    "price": 29700
  },
  {
    "name": "Paneer Kadai",
    "category": "Paneer Ka Kamal",
    "price": 26400
  },
  {
    "name": "Paneer Jalfrezi",
    "category": "Paneer Ka Kamal",
    "price": 25400
  },
  {
    "name": "Paneer Masala",
    "category": "Paneer Ka Kamal",
    "price": 27500
  },
  {
    "name": "Paneer Handi",
    "category": "Paneer Ka Kamal",
    "price": 26400
  },
  {
    "name": "Paneer Mushroom Masala",
    "category": "Paneer Ka Kamal",
    "price": 26400
  },
  {
    "name": "Paneer Pasanda",
    "category": "Paneer Ka Kamal",
    "price": 31900
  },
  {
    "name": "Paneer Bhurji",
    "category": "Paneer Ka Kamal",
    "price": 33000
  },
  {
    "name": "Paneer Palak",
    "category": "Paneer Ka Kamal",
    "price": 26400
  },
  {
    "name": "Paneer Makhanwala",
    "category": "Paneer Ka Kamal",
    "price": 31900
  },
  {
    "name": "Paneer Shahi Korma",
    "category": "Paneer Ka Kamal",
    "price": 26400
  },
  {
    "name": "Paneer Tikka Masala",
    "category": "Paneer Ka Kamal",
    "price": 33000
  },
  {
    "name": "Paneer Kolhapuri",
    "category": "Paneer Ka Kamal",
    "price": 26400
  },
  {
    "name": "Paneer Tawa",
    "category": "Paneer Ka Kamal",
    "price": 28600
  },
  {
    "name": "Paneer Do Pyaza",
    "category": "Paneer Ka Kamal",
    "price": 28600
  },
  {
    "name": "Paneer Nawabi",
    "category": "Paneer Ka Kamal",
    "price": 31900
  },
  {
    "name": "Paneer Pahadi Masala",
    "category": "Paneer Ka Kamal",
    "price": 34100
  },
  {
    "name": "Swarg Paneer Masala",
    "category": "Paneer Ka Kamal",
    "price": 34100
  },
  {
    "name": "Paneer Afghani",
    "category": "Paneer Ka Kamal",
    "price": 28600
  },
  {
    "name": "Paneer Chatpata",
    "category": "Paneer Ka Kamal",
    "price": 35200
  },
  {
    "name": "Paneer Lajawab",
    "category": "Paneer Ka Kamal",
    "price": 33000
  },
  {
    "name": "Paneer Lababdar",
    "category": "Paneer Ka Kamal",
    "price": 34700
  },
  {
    "name": "Paneer Mastani",
    "category": "Paneer Ka Kamal",
    "price": 28600
  },
  {
    "name": "Paneer Potli",
    "category": "Paneer Ka Kamal",
    "price": 37400
  },
  {
    "name": "Paneer Putta",
    "category": "Paneer Ka Kamal",
    "price": 37400
  },
  {
    "name": "Aloo Sukha Bhaji",
    "category": "Hari Bhari Sabjiya",
    "price": 9000
  },
  {
    "name": "Aloo Gobi",
    "category": "Hari Bhari Sabjiya",
    "price": 23100
  },
  {
    "name": "Aloo Mutter",
    "category": "Hari Bhari Sabjiya",
    "price": 23100
  },
  {
    "name": "Aloo Palak",
    "category": "Hari Bhari Sabjiya",
    "price": 23100
  },
  {
    "name": "Aloo Jeera",
    "category": "Hari Bhari Sabjiya",
    "price": 23100
  },
  {
    "name": "Dum Aloo Punjabi",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Dum Aloo Kolhapuri",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Dum Aloo Kashmir",
    "category": "Hari Bhari Sabjiya",
    "price": 23100
  },
  {
    "name": "Baingan Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Baingan Roast Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 23000
  },
  {
    "name": "Baingan Bharta",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Bhindi Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Bhindi Fry",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Tomato Stuffed",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Chana Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Chole Bhatura",
    "category": "Hari Bhari Sabjiya",
    "price": 30000
  },
  {
    "name": "Gobi Fry",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Gobi Mutter Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 23000
  },
  {
    "name": "Methi Mutter Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 25300
  },
  {
    "name": "Palak Mutter",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Lasooni Palak",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Mix Veg. Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 25300
  },
  {
    "name": "Hara Bara Kabab Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 28600
  },
  {
    "name": "Green Peas Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 22000
  },
  {
    "name": "Mushroom Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 24000
  },
  {
    "name": "Mushroom Kadai",
    "category": "Hari Bhari Sabjiya",
    "price": 26400
  },
  {
    "name": "Mushroom Tikka Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 28700
  },
  {
    "name": "Mushroom Tawa",
    "category": "Hari Bhari Sabjiya",
    "price": 28700
  },
  {
    "name": "Veg. Alfa Kabab Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 26000
  },
  {
    "name": "Veg. Korma",
    "category": "Hari Bhari Sabjiya",
    "price": 23000
  },
  {
    "name": "Veg. Kolhapuri",
    "category": "Hari Bhari Sabjiya",
    "price": 23100
  },
  {
    "name": "Veg. Tawa",
    "category": "Hari Bhari Sabjiya",
    "price": 28600
  },
  {
    "name": "Veg. Makhanwala",
    "category": "Hari Bhari Sabjiya",
    "price": 25300
  },
  {
    "name": "Veg. Handi",
    "category": "Hari Bhari Sabjiya",
    "price": 26400
  },
  {
    "name": "Veg. Patiala",
    "category": "Hari Bhari Sabjiya",
    "price": 27000
  },
  {
    "name": "Veg. Bhuna Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 28600
  },
  {
    "name": "Veg. Maharaja",
    "category": "Hari Bhari Sabjiya",
    "price": 26400
  },
  {
    "name": "Veg. Jaipuri",
    "category": "Hari Bhari Sabjiya",
    "price": 25300
  },
  {
    "name": "Veg. Jalfrezi",
    "category": "Hari Bhari Sabjiya",
    "price": 26400
  },
  {
    "name": "Veg. Shahi Korma",
    "category": "Hari Bhari Sabjiya",
    "price": 28600
  },
  {
    "name": "Veg. Sultana",
    "category": "Hari Bhari Sabjiya",
    "price": 27500
  },
  {
    "name": "Veg. Tikka Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 26400
  },
  {
    "name": "Veg. Chilli Mily",
    "category": "Hari Bhari Sabjiya",
    "price": 26400
  },
  {
    "name": "Veg. Kadai",
    "category": "Hari Bhari Sabjiya",
    "price": 26400
  },
  {
    "name": "Veg. Hyderabadi",
    "category": "Hari Bhari Sabjiya",
    "price": 28400
  },
  {
    "name": "Veg. Angara",
    "category": "Hari Bhari Sabjiya",
    "price": 28600
  },
  {
    "name": "Veg. Afghani",
    "category": "Hari Bhari Sabjiya",
    "price": 28600
  },
  {
    "name": "Veg. Lajawab",
    "category": "Hari Bhari Sabjiya",
    "price": 28600
  },
  {
    "name": "Veg. Nawabi",
    "category": "Hari Bhari Sabjiya",
    "price": 26000
  },
  {
    "name": "Veg. Chatpata",
    "category": "Hari Bhari Sabjiya",
    "price": 28600
  },
  {
    "name": "Veg. Queen Masala",
    "category": "Hari Bhari Sabjiya",
    "price": 28400
  },
  {
    "name": "3 in 1 Veg. Special",
    "category": "Hari Bhari Sabjiya",
    "price": 35000
  },
  {
    "name": "Veg. Falguni",
    "category": "Hari Bhari Sabjiya",
    "price": 28600
  },
  {
    "name": "Kashmiri Kofta",
    "category": "Kofta Kamal",
    "price": 25300
  },
  {
    "name": "Veg Kofta",
    "category": "Kofta Kamal",
    "price": 25300
  },
  {
    "name": "Malai Kofta",
    "category": "Kofta Kamal",
    "price": 33000
  },
  {
    "name": "Nargisi Kofta",
    "category": "Kofta Kamal",
    "price": 28000
  },
  {
    "name": "Paneer Kofta",
    "category": "Kofta Kamal",
    "price": 30800
  },
  {
    "name": "Khoya Kaju",
    "category": "Kofta Kamal",
    "price": 42900
  },
  {
    "name": "Kaju Kadai",
    "category": "Kofta Kamal",
    "price": 42900
  },
  {
    "name": "Kaju Curry",
    "category": "Kofta Kamal",
    "price": 42900
  },
  {
    "name": "Kaju Masala",
    "category": "Kofta Kamal",
    "price": 42900
  },
  {
    "name": "Kaju Paneer",
    "category": "Kofta Kamal",
    "price": 42900
  },
  {
    "name": "Dal Fry",
    "category": "Dal",
    "price": 17600
  },
  {
    "name": "Dal Tadka",
    "category": "Dal",
    "price": 20900
  },
  {
    "name": "Chapati",
    "category": "Indian Breads",
    "price": 2000
  },
  {
    "name": "Roti",
    "category": "Indian Breads",
    "price": 2600
  },
  {
    "name": "Naan",
    "category": "Indian Breads",
    "price": 5200
  },
  {
    "name": "Garlic Naan",
    "category": "Indian Breads",
    "price": 15700
  },
  {
    "name": "Cheese Naan",
    "category": "Indian Breads",
    "price": 14700
  },
  {
    "name": "Kulcha",
    "category": "Indian Breads",
    "price": 5200
  },
  {
    "name": "Onion Kulcha",
    "category": "Indian Breads",
    "price": 8800
  },
  {
    "name": "Aloo Paratha",
    "category": "Indian Breads",
    "price": 12600
  },
  {
    "name": "Gobi Paratha",
    "category": "Indian Breads",
    "price": 11000
  },
  {
    "name": "Stuffed Paratha",
    "category": "Indian Breads",
    "price": 14700
  },
  {
    "name": "Paneer Paratha",
    "category": "Indian Breads",
    "price": 15000
  },
  {
    "name": "With Extra Butter",
    "category": "Indian Breads",
    "price": 2000
  },
  {
    "name": "Sambar Rice",
    "category": "Rice",
    "price": 14000
  },
  {
    "name": "Dal Khichdi",
    "category": "Rice",
    "price": 23100
  },
  {
    "name": "Veg. Dal Khichdi",
    "category": "Rice",
    "price": 25400
  },
  {
    "name": "Palak Khichdi",
    "category": "Rice",
    "price": 23100
  },
  {
    "name": "Curd Rice",
    "category": "Rice",
    "price": 22000
  },
  {
    "name": "Jeera Rice",
    "category": "Rice",
    "price": 18700
  },
  {
    "name": "Steam Rice",
    "category": "Rice",
    "price": 15900
  },
  {
    "name": "Half Steam Rice",
    "category": "Rice",
    "price": 8000
  },
  {
    "name": "Extra Tadka",
    "category": "Rice",
    "price": 1500
  },
  {
    "name": "Veg. Pulao",
    "category": "Pulao",
    "price": 19600
  },
  {
    "name": "Green Peas Pulao",
    "category": "Pulao",
    "price": 19600
  },
  {
    "name": "Green Tawa Pulao",
    "category": "Pulao",
    "price": 25300
  },
  {
    "name": "Tawa Pulao",
    "category": "Pulao",
    "price": 19000
  },
  {
    "name": "Sp. Tawa Pulao",
    "category": "Pulao",
    "price": 25500
  },
  {
    "name": "Cheese Tawa Pulao",
    "category": "Pulao",
    "price": 27500
  },
  {
    "name": "Paneer Tawa Pulao",
    "category": "Pulao",
    "price": 24000
  },
  {
    "name": "Paneer Pulao",
    "category": "Pulao",
    "price": 22000
  },
  {
    "name": "Banarasi Pulao",
    "category": "Pulao",
    "price": 20000
  },
  {
    "name": "Cheese Pulao",
    "category": "Pulao",
    "price": 26400
  },
  {
    "name": "Kashmiri Pulao",
    "category": "Pulao",
    "price": 24200
  },
  {
    "name": "Navratan Pulao",
    "category": "Pulao",
    "price": 20000
  },
  {
    "name": "Kaju Pulao",
    "category": "Pulao",
    "price": 30000
  },
  {
    "name": "Veg. Biryani",
    "category": "Biryani",
    "price": 22000
  },
  {
    "name": "Banarasi Biryani",
    "category": "Biryani",
    "price": 22000
  },
  {
    "name": "Kashmiri Biryani",
    "category": "Biryani",
    "price": 22000
  },
  {
    "name": "Kolhapuri Biryani",
    "category": "Biryani",
    "price": 26400
  },
  {
    "name": "Navaratan Biryani",
    "category": "Biryani",
    "price": 22000
  },
  {
    "name": "Hyderabadi Biryani",
    "category": "Biryani",
    "price": 26400
  },
  {
    "name": "Handi Biryani",
    "category": "Biryani",
    "price": 31900
  },
  {
    "name": "Paneer Biryani",
    "category": "Biryani",
    "price": 31900
  },
  {
    "name": "Mushroom Biryani",
    "category": "Biryani",
    "price": 27500
  },
  {
    "name": "Cheese Biryani",
    "category": "Biryani",
    "price": 30800
  },
  {
    "name": "Dum Biryani",
    "category": "Biryani",
    "price": 32000
  },
  {
    "name": "Paneer Dum Biryani",
    "category": "Biryani",
    "price": 35000
  },
  {
    "name": "Pritam Special Biryani",
    "category": "Biryani",
    "price": 31900
  },
  {
    "name": "Pritam Special Cheese Biryani",
    "category": "Biryani",
    "price": 37000
  },
  {
    "name": "3-in-1 Special Biryani",
    "category": "Biryani",
    "price": 37000
  },
  {
    "name": "Tip - Top Biryani",
    "category": "Biryani",
    "price": 35200
  },
  {
    "name": "Punjabi Lunch (Roti/Chapati/Puri)",
    "category": "Lunch",
    "price": 23000
  },
  {
    "name": "South Indian Thali (Roti/Chapati/Puri)",
    "category": "Lunch",
    "price": 18000
  },
  {
    "name": "Deluxe Thali",
    "category": "Lunch",
    "price": 37000
  },
  {
    "name": "Veg. Clear Soup",
    "category": "Chinese Soup",
    "price": 16500
  },
  {
    "name": "Tomato Soup",
    "category": "Chinese Soup",
    "price": 17600
  },
  {
    "name": "Sweet Corn Soup",
    "category": "Chinese Soup",
    "price": 18700
  },
  {
    "name": "Lemon Coriander Soup",
    "category": "Chinese Soup",
    "price": 17600
  },
  {
    "name": "Veg. Hot & Sour Soup",
    "category": "Chinese Soup",
    "price": 17600
  },
  {
    "name": "Veg. Manchow Soup",
    "category": "Chinese Soup",
    "price": 16700
  },
  {
    "name": "Veg. Noodle Soup",
    "category": "Chinese Soup",
    "price": 18700
  },
  {
    "name": "Mushroom Soup",
    "category": "Chinese Soup",
    "price": 18700
  },
  {
    "name": "Sweet Corn Paneer Soup",
    "category": "Chinese Soup",
    "price": 22000
  },
  {
    "name": "Chinese Bhel",
    "category": "Chinese Starter",
    "price": 20900
  },
  {
    "name": "Veg. Crispy",
    "category": "Chinese Starter",
    "price": 25300
  },
  {
    "name": "Paneer Manchurian (Dry / Gravy)",
    "category": "Chinese Starter",
    "price": 25300
  },
  {
    "name": "Gobi Manchurian (Dry / Gravy)",
    "category": "Chinese Starter",
    "price": 23100
  },
  {
    "name": "Veg. Manchurian (Dry / Gravy)",
    "category": "Chinese Starter",
    "price": 22000
  },
  {
    "name": "Baby Corn Manchurian (Dry / Gravy)",
    "category": "Chinese Starter",
    "price": 25300
  },
  {
    "name": "Mushroom Manchurian (Dry / Gravy)",
    "category": "Chinese Starter",
    "price": 25300
  },
  {
    "name": "Veg Spring Roll",
    "category": "Chinese Starter",
    "price": 30800
  },
  {
    "name": "Paneer Spring Roll",
    "category": "Chinese Starter",
    "price": 28000
  },
  {
    "name": "Cheese Spring Roll",
    "category": "Chinese Starter",
    "price": 31000
  },
  {
    "name": "Veg. Lolly Pop",
    "category": "Chinese Starter",
    "price": 24000
  },
  {
    "name": "Mushroom Chilly (Dry / Gravy)",
    "category": "Chinese Starter",
    "price": 28000
  },
  {
    "name": "Paneer Chilly (Dry / Gravy)",
    "category": "Chinese Starter",
    "price": 28600
  },
  {
    "name": "Paneer 65 (Dry)",
    "category": "Chinese Starter",
    "price": 28600
  },
  {
    "name": "Paneer Butter Garlic",
    "category": "Chinese Starter",
    "price": 29000
  },
  {
    "name": "Paneer Schezwan (Dry / Gravy)",
    "category": "Chinese Starter",
    "price": 25300
  },
  {
    "name": "Paneer Crispy",
    "category": "Chinese Starter",
    "price": 36300
  },
  {
    "name": "Paneer Schezwan (Dry)",
    "category": "Chinese Starter",
    "price": 25300
  },
  {
    "name": "Veg. Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 20900
  },
  {
    "name": "Hong-Kong Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 27000
  },
  {
    "name": "Veg. Schezwan Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 25300
  },
  {
    "name": "Singapore Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 25300
  },
  {
    "name": "Mushroom Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 29700
  },
  {
    "name": "Garlic Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 21500
  },
  {
    "name": "Veg. American Chop-Suey",
    "category": "Chinese Rice and Noodles",
    "price": 31900
  },
  {
    "name": "Paneer Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 26400
  },
  {
    "name": "Manchurian Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 29700
  },
  {
    "name": "Schezwan Paneer Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 35000
  },
  {
    "name": "Veg. Tripple Schezwan Rice",
    "category": "Chinese Rice and Noodles",
    "price": 33600
  },
  {
    "name": "Veg. Hakka Noodles",
    "category": "Chinese Rice and Noodles",
    "price": 25300
  },
  {
    "name": "Mushroom Hakka Noodles",
    "category": "Chinese Rice and Noodles",
    "price": 28600
  },
  {
    "name": "Veg. Schezwan Noodles",
    "category": "Chinese Rice and Noodles",
    "price": 28600
  },
  {
    "name": "Noodles Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 21500
  },
  {
    "name": "Schezwan Noodles Fried Rice",
    "category": "Chinese Rice and Noodles",
    "price": 31000
  },
  {
    "name": "Fresh Lime Soda",
    "category": "Kuch Thanda Ho Jaye",
    "price": 8800
  },
  {
    "name": "Ginger Lemon",
    "category": "Kuch Thanda Ho Jaye",
    "price": 9000
  },
  {
    "name": "Shikanjabeen Sharbat",
    "category": "Kuch Thanda Ho Jaye",
    "price": 7500
  },
  {
    "name": "Butter Milk",
    "category": "Kuch Thanda Ho Jaye",
    "price": 8800
  },
  {
    "name": "Sweet Lassi",
    "category": "Kuch Thanda Ho Jaye",
    "price": 12000
  },
  {
    "name": "Salted Lassi",
    "category": "Kuch Thanda Ho Jaye",
    "price": 12000
  },
  {
    "name": "Mango Lassi",
    "category": "Kuch Thanda Ho Jaye",
    "price": 18700
  },
  {
    "name": "Fresh Lime Water",
    "category": "Kuch Thanda Ho Jaye",
    "price": 6600
  },
  {
    "name": "Mosambi Juice",
    "category": "Taze Fal Ka Ras",
    "price": 15400
  },
  {
    "name": "Orange Juice",
    "category": "Taze Fal Ka Ras",
    "price": 15400
  },
  {
    "name": "Pineapple Juice",
    "category": "Taze Fal Ka Ras",
    "price": 15400
  },
  {
    "name": "Ganga - Jamuna Juice",
    "category": "Taze Fal Ka Ras",
    "price": 15400
  },
  {
    "name": "Water Melon Juice",
    "category": "Taze Fal Ka Ras",
    "price": 15400
  }
];
const key = "pritam-menu-photos-2026-12-01";
export async function importPritamMenu(db:any) {
 await db.unsafe("CREATE TABLE IF NOT EXISTS demo_menu_imports (import_key text PRIMARY KEY, added integer NOT NULL, skipped integer NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
 return await db.begin(async (tx:any) => {
  const [row] = await tx.unsafe("SELECT payload::text AS payload FROM demo_snapshots WHERE account_key='owner' FOR UPDATE");
  if (!row) return {status:"no snapshot"};
  const [done] = await tx.unsafe("SELECT added,skipped FROM demo_menu_imports WHERE import_key=$1",[key]);
  if(done) return {status:"already applied",...done};
  const state = parseRestaurantSnapshot(row.payload);
  const restaurants = state.restaurants.filter((r:any)=>r.active!==false&&String(r.name).trim().toLowerCase()==="pritam fast food");
  if(restaurants.length!==1) return {status:"target not unique"};
  const rid=restaurants[0].id, menu=state.menus?.[rid], sections=state.sections?.[rid];
  if(!Array.isArray(menu)||!Array.isArray(sections)||!sections.length) return {status:"missing menu or sections"};
  const normalize=(n:any)=>String(n??"").toLowerCase().replace(/[^a-z0-9]/g,"");
  const names=new Set(menu.map((m:any)=>normalize(m.name)));
  const codes=new Set(menu.map((m:any)=>String(m.code)));
  const ids=new Set(menu.map((m:any)=>String(m.id)));
  let next=1,added=0,skipped=0;
  const rate=Number(state.branchSettings?.[rid]?.gstRateBP||0);
  for(const item of items){
   if(names.has(normalize(item.name))){skipped++;continue;}
   while(codes.has(String(next)))next++;
   const code=String(next++),id=rid+"-photo-menu-"+code;
   if(ids.has(id))throw Error("Menu ID conflict");
   menu.push({...item,id,code,nameCode:generateNameCode(item.name),active:true,available:true,priceType:"exclusive",cgstBP:Math.floor(rate/2),sgstBP:rate-Math.floor(rate/2),sectionPrices:Object.fromEntries(sections.map((s:any)=>[s.id,item.price]))});
   names.add(normalize(item.name));codes.add(code);ids.add(id);added++;
  }
  if(added)await tx.unsafe("UPDATE demo_snapshots SET payload=$1::jsonb,version=version+1,updated_at=now() WHERE account_key='owner'",[JSON.stringify(state)]);
  await tx.unsafe("INSERT INTO demo_menu_imports(import_key,added,skipped) VALUES($1,$2,$3)",[key,added,skipped]);
  return {status:"applied",added,skipped};
 });
}
