# Film Manager

This folder contains:
  - the node.js Film Manager service application;
  - all the json schemas;
  - the full Open API documentation of the REST APIs, including examples of JSON documents to be used when invoking the operations, and examples of invocations of the API operations, possibly as a Postman collection;
  - the REST APIs implementation code;
  - the database file, including some sample data.





Client start
In the FilmManager folder type in the terminal

npm start

and the client will start 


the order of client, proxy and server start does not affect the result, start them how you prefer






Client explaination

the function startFilmManagerServer starts the server on port   localhost:50053


the functions registerForNotifications (Attempts to register with the proxy) and monitorProxyConnection (Starts monitoring the proxy connection in intervals.)  are called


The function registerForNotifications is a function registers a client to receive notifications about the converter service's availability
  - Ensures the proxy is connected before registering.
  - Sends a registration request to the proxy service.
  - Logs success or failure messages.




The function convertImage is a function that converts an image from one format to another using the remote proxy service.

  - Checks if the converter is available.
  - Initiates a gRPC call to convert the image.
  - Streams the image data in chunks.
  - Handles success and error cases appropriately..



The function monitorProxyConnection is a function that periodically checks the proxy connection status.

  - Runs checkProxyConnection() every second to maintain an up-to-date connection status.



The function checkProxyConnection is a function that verifies the connection status of the proxy service.

  - Attempts to register for notifications using a temporary client.
  - Updates the global proxy connection status (isProxyConnected).
  - If the proxy is available, registers for notifications.



The function notifyStatus is a function that handles notifications regarding the converter’s availability.

  - Updates the converterAvailable flag based on the received status.
  - Logs the status update.



The function registerForNotification is a function that registers the service for notifications from the proxy.

  - Ensures the proxy is connected before registering.
  - Sends a registration request to the proxy service.
  - Logs success or failure messages.