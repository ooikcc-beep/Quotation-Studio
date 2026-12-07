export function emailUsernameError(value:string){
 if(!value)return 'Enter an email address for the username.';
 if(value.length>254)return 'The email address is too long.';
 if(value.includes(','))return 'The email address contains a comma (,). Use a full stop (.) instead, for example name@gmail.com.';
 if(/\s/.test(value))return 'Remove spaces from the email address.';
 if((value.match(/@/g)||[]).length!==1)return 'Include one @ in the email address, for example name@gmail.com.';
 const [name,domain]=value.split('@');
 if(!name||!domain)return 'Enter both parts of the email address, for example name@gmail.com.';
 if(!domain.includes('.'))return 'Add the full stop and ending to the email address, for example name@gmail.com.';
 if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value))return 'Check the email address and enter it like name@gmail.com.';
 return '';
}
export function isUsernameEmail(value:string){return !emailUsernameError(value)}
