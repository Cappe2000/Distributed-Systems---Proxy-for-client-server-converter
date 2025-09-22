'use strict';

const db = require('../components/db');
const Image = require('../components/image');

const PROTO_PATH = __dirname + '/../../Proxy/proxy.proto';
const REMOTE_URL = "localhost:50052"; // Address for the PROXY converter service    
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
var fs = require('fs');

let packageDefinition = protoLoader.loadSync(
    PROTO_PATH,
    {keepCase: true,
     longs: String,
     enums: String,
     defaults: true,
     oneofs: true
    });
let vs = grpc.loadPackageDefinition(packageDefinition).proxy;
let proxyClient = new vs.ProxyService(REMOTE_URL, grpc.credentials.createInsecure());


/**
 * Add a new image to the film
 *
 **/
exports.addImage = function(filmId, file, owner) {
    return new Promise((resolve, reject) => {

        const sql1 = "SELECT owner FROM films f WHERE f.id = ? AND f.private = 0";
        db.all(sql1, [filmId], (err, rows) => {
            if (err)
                reject(err);
            else if (rows.length === 0)
                reject(404);
            else if(owner != rows[0].owner) {
                reject(403);
            }
            else {

                var nameFile = file.filename;
                var nameWithoutExtension = nameFile.substring(0, nameFile.lastIndexOf(".") );
                var extension = nameFile.substring(nameFile.lastIndexOf(".")).replace('.', '');
                if(extension != 'jpg' && extension != 'png' && extension != 'gif'){
                    reject(415);
                    return;
                }

                // SQL query for the creation of the image
                const sql2 = 'INSERT INTO images(name) VALUES(?)';
                db.run(sql2, [nameWithoutExtension], function(err) {
                    if (err) {
                        reject(err);
                    } else {
                        var imageId = this.lastID;
                        var imageInstance = new Image(imageId, filmId, nameWithoutExtension);
                        // SQL query to associate the image to the film
                        const sql3 = 'INSERT INTO filmImages(filmId, imageId) VALUES(?, ?)';
                        db.run(sql3, [filmId, imageId], function(err) {
                            if (err) {
                            reject(err);
                            } else {
                            resolve(imageInstance);
                            }
                        });
                    }
                });



            }
        });  
    });
  }

/**
 * Retrieve the images associated to the film with ID filmId
 *
 **/
exports.getImages = function(filmId, owner) {
  console.log("sono in imageservice getImages...");
    return new Promise((resolve, reject) => {

        const sql1 = "SELECT f.owner as owner, r.reviewerId as reviewer FROM films f, reviews r WHERE f.id = ? AND f.private = 0 AND f.id = r.filmId";
        db.all(sql1, [filmId], (err, rows) => {
            if (err)
                reject(err);
            else if (rows.length === 0)
                reject(404);
            else {

                var forbidden = true;
                for (var i = 0; i < rows.length; i++) {
                    if(owner == rows[i].owner || owner == rows[i].reviewer){
                        forbidden = false;
                    }
                }

                if(forbidden){
                    reject(403);
                }
                else
                {
                    const sql2 = 'SELECT imageId, name FROM images as i, filmImages as f WHERE i.id = f.imageId AND f.filmId = ?';
                    db.all(sql2, [filmId], function(err, rows) {
                        if (err)
                            reject(err);
                        else {
                            let images = rows.map((row) => new Image(row.imageId, filmId, row.name));
                            resolve(images);
                        }
                    });
                }
            }
        }); 
    });
  }

  
/**
 * Retrieve an image data structure
 *
 **/
exports.getSingleImage = function(imageId, imageType, filmId, owner) {
    console.log("sono in imageservice getSingleImage...");
    return new Promise((resolve, reject) => {

        const sql1 = "SELECT f.owner as owner, r.reviewerId as reviewer FROM films f, reviews r WHERE f.id = ? AND f.private = 0 AND f.id = r.filmId";
        db.all(sql1, [filmId], (err, rows) => {
            if (err)
                reject(err);
            else if (rows.length === 0)
                reject(404);
            else {

                var forbidden = true;
                for (var i = 0; i < rows.length; i++) {
                    if(owner == rows[i].owner || owner == rows[i].reviewer){
                        forbidden = false;
                    }
                }

                if(forbidden){
                    reject(403);
                }
                else
                {
                    // SQL query for retrieving the imageName and finding if the image exists for that film
                    const sql2 = 'SELECT name FROM images as i, filmImages as f WHERE i.id = f.imageId AND i.id = ? AND f.filmId = ?';
                    db.all(sql2, [imageId, filmId], async function(err, rows) {
                        if (err)
                            reject(err);
                        else if (rows.length === 0)
                            resolve(404);
                        else {
                            //CASE 1: application/json
                            if(imageType == 'json'){
                                var imageInstance = new Image(imageId, filmId, rows[0].name);
                                resolve(imageInstance);
                            }
                            //Case 2: image/png, image/jpg, image/gif
                            else {
                                var nameNoExtension = rows[0].name;
                                
                                //add the extension
                                var nameFile = nameNoExtension + '.' + imageType;
                                var pathFile = __dirname + '/../uploads/' + nameFile;
                                
                                //check if there is a file saved with the requested media type
                                try {
                                    if (fs.existsSync(pathFile)) {
                                        //send the file back
                                        resolve(nameFile);
                                    }  
                                    
                                    else {
        
                                        //otherwise, I must convert the file
                                        //I search for a file, with a different extension, saved server-side
                                        var imageType2, imageType3;
                                        if(imageType == 'png'){
                                            imageType2 = 'jpg';
                                            imageType3 = 'gif'
                                        } else if(imageType == 'jpg'){
                                            imageType2 = 'png';
                                            imageType3 = 'gif'
                                        } else if(imageType == 'gif'){
                                            imageType2 = 'jpg';
                                            imageType3 = 'png'
                                        } 
        
                                        var pathFile2 = './uploads/' + nameNoExtension + '.' + imageType2;
                                        var pathFile3 = './uploads/' + nameNoExtension + '.' + imageType3;
                                        var pathOriginFile = null;
                                        var originType = null;
                                        var pathTargetFile = './uploads/' + nameFile;
                                        
                                        try {
                                            if (fs.existsSync(pathFile2)) {
                                                pathOriginFile = pathFile2;
                                                originType = imageType2;
                                            } else if(fs.existsSync(pathFile3)){
                                                pathOriginFile = pathFile3;
                                                originType = imageType3;
                                            }
                                        } catch(err) {
                                            reject(err);
                                        }
        
                                        if(pathOriginFile == null){
                                            resolve(404);
                                        }
        
                                        await convertImage(pathOriginFile, pathTargetFile, originType, imageType);
                                        resolve(nameFile);
        
                                        }
                                } catch(err) {
                                    reject(err);
                                }
                            }
                        }
                    });
                }
            }
        }); 
    });
  }


  /**
 * Delete an image from the film
 *
 **/
  exports.deleteSingleImage = function(filmId, imageId, owner) {
    return new Promise((resolve, reject) => {


        const sql1 = "SELECT owner FROM films f WHERE f.id = ? AND f.private = 0";
        db.all(sql1, [filmId], (err, rows) => {
            if (err)
                reject(err);
            else if (rows.length === 0)
                reject(404);
            else if(owner != rows[0].owner) {
                reject(403);
            }
            else {
                //I retrieve the image name
                const sql2 = 'SELECT name FROM images WHERE id = ?';
                db.all(sql2, [imageId], (err, rows) => {
                    if(err)
                        reject(err);
                    else if (rows.length === 0)
                        reject(404);
                    else {
                        var nameNoExtension = rows[0].name;
                        //DELETE
                        //firstly, I delete the relationship with the film 
                        const sql3 = 'DELETE FROM filmImages WHERE filmId = ? AND imageId = ?';
                        db.run(sql3, [filmId, imageId], (err) => {
                            if (err)
                                reject(err);
                            //secondly, I delete the image row from the database
                            else {
                                const sql4 = 'DELETE FROM images WHERE id = ?';
                                db.run(sql4, [imageId], (err) => {
                                    if (err)
                                        reject(err);
                                    //thirdly, I delete the images from the server
                                    else {
                                        var pathFile1 = './uploads/' + nameNoExtension + '.png';
                                        var pathFile2 = './uploads/' + nameNoExtension + '.jpg';
                                        var pathFile3 = './uploads/' + nameNoExtension + '.gif';
                                        if (fs.existsSync(pathFile1)) {
                                            fs.unlinkSync(pathFile1);
                                        }  
                                        if (fs.existsSync(pathFile2)) {
                                            fs.unlinkSync(pathFile2);
                                        }  
                                        if (fs.existsSync(pathFile3)) {
                                            fs.unlinkSync(pathFile3);
                                        }  

                                        resolve();
                                    }
                                });
                        }
                    });
                    }
                });
                
            }
        }); 

        
      });
  }


  let converterAvailable = false;
  let isProxyConnected = false;

  function convertImage(pathOriginFile, pathTargetFile, originType, targetType) {
      console.log("Starting image conversion...");
      if (!converterAvailable) {
          console.error("Converter is unavailable. Cannot process the request.");
          return Promise.reject(503);
      }
  
      return new Promise((resolve, reject) => {
          let call = proxyClient.fileConvert();
          let wstream = fs.createWriteStream(pathTargetFile);
          let success = false;
  
          call.on('data', (data) => {
              if (data.meta) {
                  success = data.meta.success;
                  if (!success) {
                      wstream.destroy();
                      reject(data.meta.error || 'Unknown error during conversion.');
                  }
              }
              if (data.file) {
                  wstream.write(data.file);
              }
          });
  
          call.on('end', () => {
              if (success) {
                  wstream.end();
                  console.log('File conversion completed successfully.');
                  resolve();
              } else {
                  reject('Conversion failed.');
              }
          });
  
          call.on('error', (err) => {
              console.error("Error in gRPC call:", err.message);
              wstream.destroy();
              reject(err);
          });
  
          wstream.on('error', (err) => {
              console.error('Write stream error:', err.message);
              call.end();
              reject(err.message);
          });
  
          call.write({ "meta": {"file_type_origin": originType, "file_type_target": targetType}});
  
          const max_chunk_size = 1024;
          const imageDataStream = fs.createReadStream(pathOriginFile, {highWaterMark: max_chunk_size});
  
          imageDataStream.on('end', () => call.end());
          imageDataStream.on('error', (err) => reject(err.message));
          imageDataStream.on('data', (chunk) => call.write({"file": chunk }));
      });
  }


  
  function checkProxyConnection() {
    console.log("Checking proxy connection...");
    let tempClient = new vs.ProxyService(REMOTE_URL, grpc.credentials.createInsecure());

    tempClient.registerForNotifications({ address: "localhost", port: 50053 }, (err, response) => {
        if (err) {
            if (isProxyConnected) {
                console.error(`Proxy disconnected. Reason: ${err.message}`);
                isProxyConnected = false;
                converterAvailable = false;
            } else {
                console.log("Proxy still unavailable...");
            }
        } else {
            if (!isProxyConnected) {
                console.log("Proxy reconnected. Registering for notifications...");
                registerForNotifications();
            }
            isProxyConnected = true;
        }

        tempClient.close(); 
    });
}

function registerForNotifications() {
    if (!isProxyConnected) {
        console.log("Cannot register for notifications: Proxy is offline.");
        return;
    }

    console.log("Attempting to register for notifications...");
    proxyClient.registerForNotifications({ address: "localhost", port: 50053 }, (err, response) => {
        if (err) {
            console.error(`Failed to register for notifications: ${err.message}`);
        } else {
            console.log(`Successfully registered for notifications: ${response.message}`);
        }
    });
}

function notifyStatus(call, callback) {
    const { status } = call.request;
    console.log(`Received notification: Converter is ${status}`);
    converterAvailable = (status === "available");
    callback(null, { success: true });
}

function monitorProxyConnection() {
    setInterval(checkProxyConnection, 1000);
}
function startFilmManagerServer() {
    const server = new grpc.Server();
    server.addService(vs.ProxyService.service, { notifyStatus });
    server.bindAsync("0.0.0.0:50053", grpc.ServerCredentials.createInsecure(), (err, port) => {
        if (err) {
            console.error("Failed to start Film Manager server:", err);
            process.exit(1);
        }
        console.log(`Film Manager server listening on 0.0.0.0:${port}`);
        server.start();
    });
}

startFilmManagerServer();
registerForNotifications();
monitorProxyConnection();