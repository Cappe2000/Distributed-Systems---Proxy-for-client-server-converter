# Proxy

This folder contains:
 - the proxy service application;                       
 - the proto file for the grpc service.







Proxy start:
In the Proxy folder type in the terminal

npm start

and the proxy will start 

the order of client, proxy and server start does not affect the result, start them how you prefer





Proxy explaination

I have a service in my proxy with 3 grpc calls:

service ProxyService {

  // RPC to handle image conversion requests (forwarded to Converter service)
  rpc fileConvert (stream conversion.ConversionRequest) returns (stream conversion.ConversionReply);

  // RPC to register for notifications
  rpc registerForNotifications (NotificationRequest) returns (NotificationReply);

  // RPC to receive a status update (used for notification on server availability)
  rpc notifyStatus (StatusNotification) returns (Ack);

}

How it works:

The proxy starts the grpc server on the url:         localhost:50052


The function monitorConverterAvailability is called:

    - This function continuously monitors the availability of the Converter Service.
    - It uses gRPC to check the connection state of the converter.
    - It uses a retry mechanism to check the status at regular intervals.
    - Updates the converterAvailable flag based on the state of the connection.
    - Initializes the converter client if the converter becomes available.
    - Notifies registered clients when the availability status changes.
    - Cleans up resources if the converter service goes offline. 


The function registerForNotification is function that registers a client to receive notifications about the converter service's availability.

    - Extracts the client's address and port from the request.
    - Checks the client is not already registered to avoid duplicates.
    - Adds the client to the subscribers list if not already registered.
    - Notifies the newly registered client about the current availability status.


The function notifyClients is a function that sends notifications to all registered clients about the current converter service status.

    - Iterates through the list of registered clients.
    - Sends a notification to each client with the updated status.
    - Removes clients that fail to receive notifications (they disconnected).
    - Updates the subscriber list to keep only reachable clients.


The function handleConvertImage is a function that proxies image conversion requests to the Converter Service.

    - Opens a streaming connection to the Converter Service.
    - Listens for incoming data chunks from the client.
    - Validates metadata to ensure only supported file types are processed.
    - Forwards received data chunks to the Converter Service.
    - Relays responses from the Converter Service back to the client.
    - Handles stream errors and ensures proper cleanup of resources upon completion.


