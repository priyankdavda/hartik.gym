# RepBook – free workout log

Alag app hai; gym plan wale project se koi connection nahi. Apna database: `repbook`.

## Local mein chalana
1. XAMPP Control Panel → **MySQL** Start.
2. `start-local.bat` double-click → http://localhost:8001
3. **New account** bana kar login karein.

## Folders
| Folder | Kya hai |
|---|---|
| `public/` | Website (sirf yahi folder web par khulna chahiye) |
| `app/` | API aur `config.php` (database password) |
| `database/` | Tables (`schema.sql`) aur setup script |
| `tools/` | Exercise list aur photos banane wali one-time script |

## Server par daalna (cPanel)
1. Naya subdomain banayein, jaise `repbook.aapkadomain.com`, aur uska **Document Root** `repbook/public` rakhein.
2. cPanel → **MySQL Databases**: naya database aur naya user banayein, strong password ke saath.
3. phpMyAdmin mein us database ko chun kar `database/schema.sql` **Import** karein.
4. Poora `repbook` folder upload karein, phir server par `app/config.php` mein database ka naam, user aur password likhein.
5. **SSL (https)** on karein. Iske bina offline mode, "install app" aur notification nahi chalenge.

`app/config.php` kisi ko na dein aur GitHub par na daalein. Zip banakar `public` ke andar kabhi na rakhein.

## Jaanne layak baatein
- Sab kuch free hai. Koi bhi naya account bana sakta hai; band karna ho toh `config.php` mein `allow_register` ko `false` karein.
- **"Password bhool gaya" abhi nahi hai** (email bhejne ka system nahi laga).
- Rest timer ki notification tabhi aati hai jab app background mein khula ho. Phone app band kar de toh nahi aayegi.
- Exercise data aur photos: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (public domain).
