[![Review Assignment Due Date](https://classroom.github.com/assets/deadline-readme-button-22041afd0340ce965d47ae6ef1cefeee28c7c493a6346c4f15d667ab976d596c.svg)](https://classroom.github.com/a/F7vhqxaE)
# Exam Call 2

The structure of this repository is the following:
  - "FilmManager" contains the node.js Film manager service application (including documentation for REST APIs and JSON schemas);
  - "JavaServer" contains the Java Converter service application;
  - "Proxy" contains the node.js proxy service application.






The JSON schemas are the same as the lab, 

In the API document i added error 503 in the cases the proxy or the converter server are unreachable when a request tries to reach them, with the message "Conversion server or Proxy unavailable"

"503": {
            "description": "Conversion server or Proxy unavailable",
            "content": {}
          }


related to this, in the ImageController.js i have


else if (response == 503){
        utils.writeJson(res, { errors: [{ 'param': 'Server', 'msg': 'The proxy or conversion server are currently not online' }], }, 503);
      }




instructions to run the code


Proxy start:
In the Proxy folder type in the terminal

npm start

and the proxy will start 




Client start
In the FilmManager folder type in the terminal

npm start

and the client will start 





Server start
I did not change the server files, the pom.xml gave me some trouble, but the one i have currently works

I used the java extension on VSCode, that allows to use a start button to start the java server (on the ConversionServer.java file), along with maven (maven clean, install and compile), and should work without any fixes if maven is installed on the machine

It's also possible to start the server with eclipse like it was shown in the labs, again i did not change the server files




The order of client, proxy and server start does not affect the result, start them how you prefer




I also added a directory with the windows project just in case
