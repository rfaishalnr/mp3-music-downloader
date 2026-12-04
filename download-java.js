const fs = require('fs');
const https = require('https');
const { exec } = require('child_process');

const url = 'https://download.java.net/java/GA/jdk21.0.2/f2283984656d49d69e91c558476027ac/13/GPL/openjdk-21.0.2_windows-x64_bin.zip';
const dest = 'jdk-21.zip';

console.log('Downloading Java 21...');
const file = fs.createWriteStream(dest);

https.get(url, function(response) {
  response.pipe(file);
  file.on('finish', function() {
    file.close(function() {
      console.log('Download complete! Extracting...');
      exec(`tar -xf ${dest}`, (error, stdout, stderr) => {
        if (error) {
           // Fallback to powershell extraction without progress bar
           console.log('Tar failed, trying powershell...');
           exec(`powershell -Command "$ProgressPreference = 'SilentlyContinue'; Expand-Archive -Path ${dest} -DestinationPath jdk-21 -Force"`, (e2, so2, se2) => {
             if (e2) console.error('Extraction failed:', e2);
             else console.log('Extraction complete!');
           });
        } else {
           console.log('Extraction complete!');
        }
      });
    });
  });
}).on('error', function(err) {
  fs.unlink(dest, () => {});
  console.error('Error downloading:', err.message);
});
