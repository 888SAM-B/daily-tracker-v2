const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

if (!process.env.MONGO_URI) {
    console.error('❌ ERROR: MONGO_URI is not set in backend/.env');
    process.exit(1);
}

const maskedUri = process.env.MONGO_URI.replace(/\/\/([^:@]+):([^@]+)@/, '//$1:****@');
console.log('Attempting to connect to:', maskedUri);

mongoose.connect(process.env.MONGO_URI, { family: 4 })
    .then(() => {
        console.log('✅ SUCCESS: Connected to MongoDB Atlas!');
        process.exit(0);
    })
    .catch(err => {
        console.error('❌ ERROR: Could not connect to MongoDB Atlas');
        console.error('Error Details:', err.message);
        if (err.message.includes('queryTxt ETIMEOUT')) {
            console.log('\n💡 Tip: This often means your network is blocking the connection or your DNS is slow.');
        } else if (err.message.includes('IP address')) {
            console.log('\n💡 Tip: Your IP address might not be whitelisted in Atlas.');
        } else if (err.message.includes('Authentication failed')) {
            console.log('\n💡 Tip: Check your username and password in the .env file.');
        }
        process.exit(1);
    });
