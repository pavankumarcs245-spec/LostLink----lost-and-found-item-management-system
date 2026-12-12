import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is not defined in environment variables.');
  }

  const options = {};

  // Support TLS CA certificate path (e.g., Aiven or custom TLS MongoDB deployments)
  if (process.env.MONGODB_TLS_CA_PATH) {
    const caPath = path.resolve(process.env.MONGODB_TLS_CA_PATH);
    if (fs.existsSync(caPath)) {
      options.tls = true;
      options.tlsCAFile = caPath;
    }
  }

  const conn = await mongoose.connect(mongoUri, options);
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn;
};

export default connectDB;
