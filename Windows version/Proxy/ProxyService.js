'use strict';

const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');


// gRPC Proto Paths
const PROTO_CONVERTER = __dirname + '/../JavaServer/src/main/proto/conversion.proto'; //server proto
const PROTO_PROXY = __dirname + '/proxy.proto';
let packageDefinition = protoLoader.loadSync(
    PROTO_PROXY,
    {keepCase: true,
     longs: String,
     enums: String,
     defaults: true,
     oneofs: true
    });
let vs = grpc.loadPackageDefinition(packageDefinition).proxy;


// Remote Converter Service
const REMOTE_CONVERTER_URL = "localhost:50051"; // Replace with actual Converter address
let converterClient = null;

// Load proto files
const converterProto = grpc.loadPackageDefinition(protoLoader.loadSync(PROTO_CONVERTER, { keepCase: true }));
const proxyProto = grpc.loadPackageDefinition(protoLoader.loadSync(PROTO_PROXY, { keepCase: true }));

// Availability and Notifications
let converterAvailable = false;
let subscribers = [];

// gRPC Server Initialization
const server = new grpc.Server();








// function to register and save the client address and port
function registerForNotifications(call, callback) {
    //i take the parameters from the request in the call
    const { address, port } = call.request;

    //i avoid to register the same client multiple times
    const isAlreadyRegistered = subscribers.some((sub) => sub.address === address && sub.port === port);

    if (!isAlreadyRegistered) {
        subscribers.push({ address, port });
        console.log(`Client registered for notifications: ${address}:${port}, now notfying it for the first time`);
        
        notifyClients(converterAvailable ? "available" : "unavailable");

        callback(null, { success: true, message: "Registered successfully" });
    } else {
        callback(null, { success: false, message: "Client is already registered." });
    }
}



//0 => idle
//1 => connecting
//2 => ready
//3 => transitient failure 
//4 => fatal failure (shutdown)
// Monitor the Converter's availability
function monitorConverterAvailability() {
    const retryInterval = 1000; // Retry every second
    const channel = new grpc.Channel(
        REMOTE_CONVERTER_URL,
        grpc.credentials.createInsecure(),
        {}
    );

    let currentStatus = null;

    function checkChannelState() {
        const state = channel.getConnectivityState(false); // Get current channel state
        //console.log(`[Proxy Service]: Current gRPC channel state: ${state}`);

        if (state !== currentStatus) {
            currentStatus = state;

            if (state === grpc.connectivityState.READY) {
                console.log("[Proxy Service]: Converter service is available.");
                converterAvailable = true;


                if (!converterClient) {
                    console.log("[Proxy Service]: Initializing converterClient.");
                    converterClient = new converterProto.conversion.Converter(
                        REMOTE_CONVERTER_URL,
                        grpc.credentials.createInsecure()
                    );
                    console.log("[Proxy Service]: Initialized converterClient.");
                }


                notifyClients("available");

            } else if (state === grpc.connectivityState.TRANSIENT_FAILURE || state === grpc.connectivityState.SHUTDOWN) {
                console.log("[Proxy Service]: Converter service is unavailable.");
                converterAvailable = false;

                
                // Nullify the converter client when unavailable
                if (converterClient) {
                    converterClient = null;
                    console.log("[Proxy Service]: Cleared converterClient.");
                }
                

                notifyClients("unavailable");
            }
        }

        // Watch for changes in state
        channel.watchConnectivityState(state, Date.now() + retryInterval, (err) => {
            if (err) {
                //console.error("[Proxy Service Error]: Error watching state:", err.message);
                setTimeout(checkChannelState, retryInterval); // Retry if there's an error
                return;
            }

            checkChannelState(); // Recheck channel state when the state changes
        });

        // Try to reconnect if the state isn't READY
        if (state !== grpc.connectivityState.READY) {
            channel.getConnectivityState(true);
        }
    }

    checkChannelState();
}


// Notify registered clients
async function notifyClients(status) {
    console.log(`[Proxy Service]: Notifying clients about status: ${status}`);
    console.log("Current subscribers:", subscribers);

    const updatedSubscribers = [];

    for (const { address, port } of subscribers) {
        const client = new vs.ProxyService(`${address}:${port}`, grpc.credentials.createInsecure());

        try {
            await new Promise((resolve, reject) => {
                client.notifyStatus({ status }, (err) => {
                    if (err) {
                        console.error(`Failed to notify ${address}:${port}:`, err.message);
                        reject(err);
                    } else {
                        console.log(`Notified ${address}:${port} about status: ${status}`);
                        resolve();
                    }
                });
            });

            // Add the subscriber to the updated list if no error occurred
            updatedSubscribers.push({ address, port });
        } catch (err) {
            console.log(`Removing ${address}:${port} due to failed notification.`);
        }
    }

    subscribers = updatedSubscribers;
}



/**
 * Handle image conversion requests by proxying to the Converter Service.
 */
function handleConvertImage(call) {
  console.log("proxy trying to convert image");

  // Open a stream to the Converter Service
  const proxyCall = converterClient.fileConvert();

  // Handle incoming data from the client
  call.on('data', (chunk) => {
    console.log("Received chunk from client.");
      if (chunk.meta) {
          // Validate metadata
          const { file_type_origin, file_type_target } = chunk.meta;
          const validTypes = ['png', 'jpg', 'gif'];
          if (!validTypes.includes(file_type_origin) || !validTypes.includes(file_type_target)) {
              call.emit('error', {
                  code: grpc.status.INVALID_ARGUMENT,
                  message: `Unsupported file type. Supported types are: ${validTypes.join(', ')}`,
              });
              return;
          }
      }

      // Forward the chunk to the Converter Service
      proxyCall.write(chunk);
  });

  // Handle the end of the stream from the client
  call.on('end', () => {
      console.log("Received end of stream from client.");
      proxyCall.end(); 
  });

  // Handle errors from the client stream
  call.on('error', (err) => {
      console.error("Error from client:", err.message);
      proxyCall.end();
  });

  // Forward responses from the Converter Service to the client
  proxyCall.on('data', (chunk) => {
      console.log("Received chunk from Converter Service.");
      call.write(chunk); 
  });

  proxyCall.on('end', () => {
      console.log("End of stream from Converter Service.");
      call.end(); 
  });

  proxyCall.on('error', (err) => {
      console.error("Error from Converter Service:", err.message);
      call.emit('error', {
          code: grpc.status.INTERNAL,
          message: `Error from Converter Service: ${err.message}`,
      });
  });
}





server.addService(proxyProto.proxy.ProxyService.service, {
    fileConvert: handleConvertImage,
    registerForNotifications,
    notifyStatus: () => {},

});

function startServer() {
    const PORT = 50052; 
    server.bindAsync(`0.0.0.0:${PORT}`, grpc.ServerCredentials.createInsecure(), (err, port) => {
        if (err) {
            console.error("Failed to start Proxy Service:", err);
            process.exit(1);
        }
        console.log(`Proxy Service running at http://localhost:${port}`);
        server.start();
    });
}

startServer();
monitorConverterAvailability();
